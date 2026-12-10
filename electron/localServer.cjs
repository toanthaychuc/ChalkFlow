'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);

const FALLBACK_TEX_BIN = 'D:\\FileProgram\\Latex\\texlive\\2026\\bin\\windows';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
};

const DEFAULT_PREAMBLE = [
  '\\usepackage[utf8]{vietnam}',
  '\\usepackage{amsmath,amssymb,yhmath,mathrsfs,fontawesome}',
  '\\let\\widering\\relax',
  '\\usepackage{esvect}',
  '\\let\\vec\\vv',
  '\\let\\overrightarrow\\vv',
  '\\usepackage{enumerate,array,makecell,multirow,longtable,xtab}',
  '\\usepackage{qrcode,stackengine,scalerel}',
  '\\usepackage{tikz,tkz-tab,tkz-linknodes}',
  '\\usepackage{tkz-euclide}',
  '\\usepackage{tikz-3dplot}',
  '\\usetikzlibrary{shapes.geometric,arrows,arrows.meta,calc,intersections,angles,quotes,patterns,snakes,positioning,shapes.misc,decorations.pathreplacing,decorations.markings,math,3d,shadings,backgrounds,through}',
  '\\usepackage{pgfplots}',
  '\\usepgfplotslibrary{fillbetween}',
  '\\pgfplotsset{compat=1.18}',
  '\\usepackage{forest}',
  '\\usepackage[most]{tcolorbox}',
  '\\usepackage{ex_tkz-euclide}',
  '\\usepackage[solcolor]{ex_test}',
  '\\usepackage{tasks}',
  '\\providecommand{\\hoac}[1]{\\left[\\begin{aligned}#1\\end{aligned}\\right.}',
  '\\providecommand{\\heva}[1]{\\left\\{\\begin{aligned}#1\\end{aligned}\\right.}',
  '\\providecommand{\\dangersign}[1][2ex]{%',
  '  \\renewcommand\\stacktype{L}%',
  '  \\scaleto{\\stackon[1.3pt]{\\color{red}$\\triangle$}{\\fontsize{4}{0}\\selectfont !}}{#1}%',
  '}',
  '\\tikzset{node style/.append style={fill=none}, on double/.style={fill=none}, fondT/.style={fill=none}, fondL/.style={fill=none}, fondV/.style={fill=none}}',
].join('\n');

const CASIO_FALLBACK_MACROS = `
\\makeatletter
\\newcommand{\\cf@casiokey}[1]{{\\footnotesize\\sffamily\\bfseries\\fboxsep=1.2pt\\fbox{\\strut #1}}}%
\\providecommand{\\key}[1]{\\cf@casiokey{#1}}%
\\providecommand{\\onk}{\\cf@casiokey{ON}}%
\\providecommand{\\ack}{\\cf@casiokey{AC}}%
\\providecommand{\\shiftk}{\\cf@casiokey{SHIFT}}%
\\providecommand{\\alphak}{\\cf@casiokey{ALPHA}}%
\\providecommand{\\menuk}{\\cf@casiokey{MENU}}%
\\providecommand{\\delk}{\\cf@casiokey{DEL}}%
\\providecommand{\\calck}{\\cf@casiokey{CALC}}%
\\providecommand{\\engk}{\\cf@casiokey{ENG}}%
\\providecommand{\\optnk}{\\cf@casiokey{OPTN}}%
\\providecommand{\\stok}{\\cf@casiokey{STO}}%
\\providecommand{\\abovek}{\\cf@casiokey{$\\blacktriangle$}}%
\\providecommand{\\belowk}{\\cf@casiokey{$\\blacktriangledown$}}%
\\providecommand{\\leftk}{\\cf@casiokey{$\\blacktriangleleft$}}%
\\providecommand{\\rightk}{\\cf@casiokey{$\\blacktriangleright$}}%
\\providecommand{\\intk}{\\cf@casiokey{$\\int$}}%
\\providecommand{\\vark}{\\cf@casiokey{$x$}}%
\\providecommand{\\dfrack}{\\cf@casiokey{$\\frac{\\square}{\\square}$}}%
\\providecommand{\\sqrtk}{\\cf@casiokey{$\\sqrt{\\square}$}}%
\\providecommand{\\inversek}{\\cf@casiokey{$x^{-1}$}}%
\\providecommand{\\logk}{\\cf@casiokey{log}}%
\\providecommand{\\lnk}{\\cf@casiokey{ln}}%
\\providecommand{\\tank}{\\cf@casiokey{tan}}%
\\providecommand{\\cosk}{\\cf@casiokey{cos}}%
\\providecommand{\\sink}{\\cf@casiokey{sin}}%
\\providecommand{\\circk}{\\cf@casiokey{$^\\circ{}'{''}$}}%
\\providecommand{\\signk}{\\cf@casiokey{$(-)$}}%
\\providecommand{\\openk}{\\cf@casiokey{(}}%
\\providecommand{\\closek}{\\cf@casiokey{)}}%
\\providecommand{\\convertk}{\\cf@casiokey{S$\\Leftrightarrow$D}}%
\\providecommand{\\dotk}{\\cf@casiokey{.}}%
\\providecommand{\\ansk}{\\cf@casiokey{Ans}}%
\\providecommand{\\subk}{\\cf@casiokey{-}}%
\\providecommand{\\addk}{\\cf@casiokey{+}}%
\\providecommand{\\mulk}{\\cf@casiokey{$\\times$}}%
\\providecommand{\\divk}{\\cf@casiokey{$\\div$}}%
\\providecommand{\\equalk}{\\cf@casiokey{=}}%
\\providecommand{\\morerememberk}{\\cf@casiokey{M+}}%
\\providecommand{\\zerok}{\\cf@casiokey{0}}\\providecommand{\\onek}{\\cf@casiokey{1}}\\providecommand{\\twok}{\\cf@casiokey{2}}%
\\providecommand{\\threek}{\\cf@casiokey{3}}\\providecommand{\\fourk}{\\cf@casiokey{4}}\\providecommand{\\fivek}{\\cf@casiokey{5}}%
\\providecommand{\\sixk}{\\cf@casiokey{6}}\\providecommand{\\sevenk}{\\cf@casiokey{7}}\\providecommand{\\eightk}{\\cf@casiokey{8}}%
\\providecommand{\\ninek}{\\cf@casiokey{9}}%
\\makeatother
`;

const CASIO_MACRO_DETECT_RE =
  /\\(?:onk|ack|shiftk|alphak|menuk|delk|calck|engk|optnk|stok|abovek|belowk|leftk|rightk|intk|vark|dfrack|sqrtk|inversek|logk|lnk|tank|cosk|sink|circk|signk|openk|closek|convertk|dotk|ansk|subk|addk|mulk|divk|equalk|morerememberk|zerok|onek|twok|threek|fourk|fivek|sixk|sevenk|eightk|ninek|key|CS580)\b/;

const INTERVAL_MACROS = `
\\providecommand{\\IntervalLR}[2]{\\def\\pre{#1}\\def\\next{#2}}
\\providecommand{\\skipInterval}{0.5cm}
\\providecommand{\\colorInterval}{black}
\\providecommand{\\IntervalGRF}[4]{%
  \\coordinate [label={center:$#1$},label=below:$\\rule{0pt}{\\skipInterval}#2$] (a) at (\\pre,0);
  \\coordinate [label={center:$#3$},label=below:$\\rule{0pt}{\\skipInterval}#4$] (b) at (\\next,0);
  \\fill[pattern=north east lines,pattern color=\\colorInterval](\\pre,-3pt)rectangle(\\next,3pt);
}
`;

function resolveBinary(name) {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  const candidate = path.join(FALLBACK_TEX_BIN, exe);
  if (fs.existsSync(candidate)) {
    return candidate;
  }
  return name;
}

function sanitizeTikzSnippet(raw) {
  let code = raw
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\/\s*[+-]?\s*\$\$\s*([,}])/g, '/$1')
    .replace(/font=\\footnotesize/g, '')
    .trim();

  if (/\\begin\{document\}/i.test(code)) {
    return code;
  }

  if (
    /\\begin\{axis\}/i.test(code) &&
    !/\\begin\{(?:tikzpicture|pgfpicture)\}/i.test(code)
  ) {
    return `\\begin{tikzpicture}\n${code}\n\\end{tikzpicture}`;
  }

  if (
    !/\\begin\{(?:tikzpicture|pgfpicture|forest|tabular|tabularx|longtable|array|tcolorbox|center|enumerate|itemize|align\*?|gather\*?|cases)\}/i.test(
      code
    )
  ) {
    code = `\\begin{tikzpicture}[>=stealth,line join=round,line cap=round]\n${code}\n\\end{tikzpicture}`;
  }

  return code;
}

function buildStandaloneTexDocument(tikzCode, customPreamble) {
  const fixed = sanitizeTikzSnippet(tikzCode);
  if (/\\documentclass\b/i.test(fixed) && /\\begin\{document\}/i.test(fixed)) {
    return fixed;
  }
  const extra = customPreamble && customPreamble.trim() ? `\n${customPreamble.trim()}\n` : '\n';
  const casioBlock = CASIO_MACRO_DETECT_RE.test(fixed) ? CASIO_FALLBACK_MACROS : '';
  return `\\documentclass[border=2pt,varwidth=40cm]{standalone}
${DEFAULT_PREAMBLE}${casioBlock}${extra}${INTERVAL_MACROS}
\\begin{document}
${fixed}
\\end{document}
`;
}

function namespaceSvg(svgContent) {
  const uid = crypto.randomBytes(4).toString('hex');
  return svgContent
    .replace(/\sid="([^"]+)"/g, ` id="$1-${uid}"`)
    .replace(/xlink:href="#([^"]+)"/g, `xlink:href="#$1-${uid}"`)
    .replace(/\shref="#([^"]+)"/g, ` href="#$1-${uid}"`)
    .replace(/url\(\s*#([^)]+)\s*\)/g, `url(#$1-${uid})`);
}

function parseSvgDimensions(svgContent) {
  const vbMatch = svgContent.match(/viewBox="[\d.\-]+\s+[\d.\-]+\s+([\d.]+)\s+([\d.]+)"/i);
  const wAttr = svgContent.match(/\bwidth="([\d.]+)(?:pt|px)?"/i);
  const hAttr = svgContent.match(/\bheight="([\d.]+)(?:pt|px)?"/i);

  const ptToPx = 96 / 72;
  let w = wAttr ? parseFloat(wAttr[1]) : vbMatch ? parseFloat(vbMatch[1]) : 260;
  let h = hAttr ? parseFloat(hAttr[1]) : vbMatch ? parseFloat(vbMatch[2]) : 200;

  if (/\bwidth="[\d.]+pt"/i.test(svgContent)) w *= ptToPx;
  if (/\bheight="[\d.]+pt"/i.test(svgContent)) h *= ptToPx;

  return {
    width: Math.max(48, Math.round(w * 1.35)),
    height: Math.max(48, Math.round(h * 1.35)),
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function startLocalServer({ distDir, texSupportDir, preferredPort = 14173 }) {
  const svgCache = new Map();

  function buildTexProcessEnv() {
    if (!texSupportDir || !fs.existsSync(texSupportDir)) {
      return process.env;
    }
    const existing = process.env.TEXINPUTS ? `${process.env.TEXINPUTS}${path.delimiter}` : '';
    return {
      ...process.env,
      TEXINPUTS: `${texSupportDir}${path.delimiter}${existing}`,
    };
  }

  async function compileTikzToSvg(tikzCode, preamble) {
    const texSource = buildStandaloneTexDocument(tikzCode, preamble);
    const hash = crypto.createHash('md5').update(texSource).digest('hex');
    const cached = svgCache.get(hash);
    if (cached) {
      return {
        svg: namespaceSvg(cached.svg),
        width: cached.width,
        height: cached.height,
      };
    }

    const pdflatexBin = resolveBinary('pdflatex');
    const pdftocairoBin = resolveBinary('pdftocairo');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chalkflow-tikz-'));

    try {
      const texFile = path.join(tmpDir, 'main.tex');
      const pdfFile = path.join(tmpDir, 'main.pdf');
      const svgFile = path.join(tmpDir, 'main.svg');
      fs.writeFileSync(texFile, texSource, 'utf8');

      try {
        await execFileAsync(
          pdflatexBin,
          ['-interaction=nonstopmode', '-halt-on-error', `-output-directory=${tmpDir}`, texFile],
          { timeout: 35000, windowsHide: true, env: buildTexProcessEnv() }
        );
      } catch (err) {
        const logFile = path.join(tmpDir, 'main.log');
        let detail = err instanceof Error ? err.message : 'pdflatex compilation failed';
        if (fs.existsSync(logFile)) {
          const logText = fs.readFileSync(logFile, 'utf8');
          const bangLines = logText.match(/^!.*$/gm);
          if (bangLines && bangLines.length > 0) {
            detail = bangLines.slice(0, 4).join('\n');
          } else {
            const tail = logText.split('\n').slice(-12).join('\n');
            detail = tail || detail;
          }
        }
        throw new Error(detail);
      }

      await execFileAsync(pdftocairoBin, ['-svg', pdfFile, svgFile], {
        timeout: 20000,
        windowsHide: true,
      });

      const rawSvg = fs.readFileSync(svgFile, 'utf8');
      const dims = parseSvgDimensions(rawSvg);
      svgCache.set(hash, { svg: rawSvg, width: dims.width, height: dims.height });

      return {
        svg: namespaceSvg(rawSvg),
        width: dims.width,
        height: dims.height,
      };
    } finally {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  const requestHandler = async (req, res) => {
    try {
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const pathname = decodeURIComponent(urlObj.pathname);

      if (pathname === '/api/tikz-health') {
        const pdflatexBin = resolveBinary('pdflatex');
        const pdftocairoBin = resolveBinary('pdftocairo');
        sendJson(res, 200, {
          ok: fs.existsSync(pdflatexBin) || pdflatexBin === 'pdflatex',
          pdflatex: pdflatexBin,
          pdftocairo: pdftocairoBin,
          texSupportDir: texSupportDir && fs.existsSync(texSupportDir) ? texSupportDir : null,
        });
        return;
      }

      if (pathname === '/api/compile-tikz' && req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          const tikzCode = typeof body.tikzCode === 'string' ? body.tikzCode : '';
          const preamble = typeof body.preamble === 'string' ? body.preamble : undefined;
          if (!tikzCode.trim()) {
            sendJson(res, 400, { error: 'Thiếu mã TikZ cần biên dịch' });
            return;
          }
          const result = await compileTikzToSvg(tikzCode, preamble);
          sendJson(res, 200, result);
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Lỗi biên dịch TikZ';
          sendJson(res, 500, { error: message });
        }
        return;
      }

      // Serve static files from distDir
      const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const resolvedRoot = path.resolve(distDir);
      let filePath = path.resolve(resolvedRoot, relPath);

      // Guard against directory traversal
      if (!filePath.startsWith(resolvedRoot)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        // SPA fallback for client routes
        filePath = path.join(resolvedRoot, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const data = fs.readFileSync(filePath);
      res.statusCode = 200;
      res.setHeader('Content-Type', mime);
      if (ext === '.html' || path.basename(filePath) === 'sw.js') {
        res.setHeader('Cache-Control', 'no-cache');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
      res.end(data);
    } catch (err) {
      res.statusCode = 500;
      res.end(err instanceof Error ? err.message : 'Internal server error');
    }
  };

  const serverV4 = http.createServer(requestHandler);
  let serverV6 = null;

  return new Promise((resolve, reject) => {
    const listenOn = (port) => {
      serverV4.once('error', (err) => {
        if (err && err.code === 'EADDRINUSE' && port !== 0) {
          listenOn(0);
          return;
        }
        reject(err);
      });
      serverV4.listen(port, '127.0.0.1', () => {
        const addr = serverV4.address();
        const actualPort = typeof addr === 'object' && addr ? addr.port : port;

        // Also bind IPv6 loopback (::1) on the same port so http://localhost works immediately on Windows
        const v6 = http.createServer(requestHandler);
        v6.on('error', () => {
          // Ignore if IPv6 is unavailable or port already bound on ::1
        });
        v6.listen(actualPort, '::1', () => {
          serverV6 = v6;
        });

        resolve({
          server: {
            close: () => {
              try {
                serverV4.close();
              } catch {
                // Ignore
              }
              if (serverV6) {
                try {
                  serverV6.close();
                } catch {
                  // Ignore
                }
              }
            },
          },
          port: actualPort,
          url: `http://localhost:${actualPort}`,
        });
      });
    };
    listenOn(preferredPort);
  });
}

module.exports = { startLocalServer };
