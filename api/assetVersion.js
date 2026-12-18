/**
 * 정적 파일(js·css 등) 버전 캐시
 *
 * - 서버가 시작할 때 정적 폴더의 파일마다 내용 해시(sha256 앞 10자리)를 계산한다.
 *   Docker 이미지에 들어간 파일 그대로 계산하므로 배포할 때 따로 할 일이 없다(빌드마다 자동).
 * - HTML 을 내보낼 때 src="/js/x.js"·href="/css/y.css" 처럼 같은 출처 정적 파일 주소에 ?v=<해시> 를 붙인다.
 * - ?v= 가 현재 파일 해시와 같은 요청 → Cache-Control: public, max-age=31536000, immutable
 *   (앱·브라우저가 1년 동안 다시 묻지 않음. 파일이 바뀌면 해시가 바뀌어 주소가 달라지므로 새 파일을 받는다.)
 * - ?v= 가 없거나 다른 요청(동적 로딩, 배포 중 이전/다음 리비전 섞임 등) → Cache-Control: no-cache + ETag
 *   (매번 서버에 확인 → 바뀌지 않았으면 304). 오래된 파일이 고착되지 않는다.
 * - HTML 자체는 항상 no-cache(+ETag) → 배포 즉시 새 해시 주소가 반영된다.
 * - /api 응답에는 관여하지 않는다.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const IMMUTABLE = 'public, max-age=31536000, immutable';
const REVALIDATE = 'no-cache';
const SKIP = /(\.bak[^/]*|\.map|~)$|(^|\/)\./; // 백업·숨김 파일은 버전 대상에서 제외(서빙은 기존대로)

function hashFile(file) {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 10);
}

/**
 * @param {{prefix: string, dir: string}[]} mounts  URL 접두사('/js', '' 등)와 실제 폴더. 앞의 것이 우선(express.static 순서와 같게).
 */
function createAssetVersioner(mounts) {
    const byUrl = new Map();   // '/js/app.js' → hash
    const byFile = new Map();  // 절대경로 → hash

    function walk(prefix, dir, rel) {
        let entries;
        try { entries = fs.readdirSync(path.join(dir, rel), { withFileTypes: true }); } catch (e) { return; }
        for (const ent of entries) {
            const relPath = rel ? `${rel}/${ent.name}` : ent.name;
            if (SKIP.test(relPath)) continue;
            if (ent.isDirectory()) { walk(prefix, dir, relPath); continue; }
            if (!ent.isFile()) continue;
            const abs = path.join(dir, relPath);
            const h = hashFile(abs);
            byFile.set(abs, h);
            const url = `${prefix}/${relPath}`;
            if (!byUrl.has(url)) byUrl.set(url, h);
        }
    }

    const t0 = Date.now();
    mounts.forEach(m => walk(m.prefix.replace(/\/$/, ''), m.dir, ''));
    const buildMs = Date.now() - t0;

    /** HTML 안 같은 출처 정적 파일 주소(src·href)에 ?v=해시 를 붙인다. 이미 ?/# 가 있는 주소는 그대로 둔다. */
    function rewriteHtml(html) {
        return html.replace(/(\b(?:src|href)\s*=\s*)(["'])(\/(?!\/)[^"'?#\s<>]+)\2/g, (all, attr, q, url) => {
            const h = byUrl.get(url);
            return h ? `${attr}${q}${url}?v=${h}${q}` : all;
        });
    }

    /** express.static 옵션: 버전이 맞는 요청만 1년 immutable, 나머지는 매번 확인 */
    function staticOptions(extra = {}) {
        return {
            etag: true,
            lastModified: true,
            ...extra,
            setHeaders(res, filePath) {
                const h = byFile.get(filePath);
                const v = res.req && res.req.query ? res.req.query.v : undefined;
                res.setHeader('Cache-Control', h && v === h ? IMMUTABLE : REVALIDATE);
            },
        };
    }

    /**
     * HTML 파일을 버전 주소로 바꿔 보내는 핸들러. 파일이 바뀌면(mtime) 다시 만든다.
     * res.send 가 ETag 를 붙이고 If-None-Match 가 같으면 304 를 돌려준다.
     */
    function htmlHandler(resolveFile, transform = null) {
        let cache = { file: null, mtime: 0, html: '' };
        return (req, res) => {
            const file = resolveFile();
            if (!file) return res.status(500).json({ error: 'Frontend index.html not found' });
            const mtime = fs.statSync(file).mtimeMs;
            if (cache.file !== file || cache.mtime !== mtime) {
                const html = rewriteHtml(fs.readFileSync(file, 'utf8'));
                cache = { file, mtime, html: transform ? transform(html) : html };
            }
            res.set('Cache-Control', REVALIDATE);
            res.type('html').send(cache.html);
        };
    }

    return {
        rewriteHtml,
        staticOptions,
        htmlHandler,
        versionOf: url => byUrl.get(url),
        stats: () => ({ files: byUrl.size, buildMs }),
    };
}

module.exports = { createAssetVersioner, IMMUTABLE, REVALIDATE };
