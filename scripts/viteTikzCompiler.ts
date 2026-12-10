import type { Plugin, ViteDevServer, PreviewServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);

const FALLBACK_TEX_BIN = 'D:\\FileProgram\\Latex\\texlive\\2026\\bin\\windows';
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const TEX_SUPPORT_DIR = path.join(MODULE_DIR, 'tex');

function resolveBinary(name: string): string {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  const candidate = path.join(FALLBACK_TEX_BIN, exe);
  if (fs.existsSync(candidate)) {
    return candidate;
  }
  return name;
}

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

function sanitizeTikzSnippet(raw: string): string {
  let code = raw
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\/\s*[+-]?\s*\$\$\s*([,}])/g, '/$1')
    .replace(/font=\\footnotesize/g, '')
    .trim();

  if (/\\begin\{document\}/i.test(code)) {
    return code;
  }

  // Standalone pgfplots axis without an outer tikzpicture must be wrapped in tikzpicture
  if (
    /\\begin\{axis\}/i.test(code) &&
    !/\\begin\{(?:tikzpicture|pgfpicture)\}/i.test(code)
  ) {
    return `\\begin{tikzpicture}\n${code}\n\\end{tikzpicture}`;
  }

  // Standalone non-TikZ diagram/layout environments (forest, tabular, tcolorbox, etc.) must NOT be wrapped in tikzpicture
  if (
    !/\\begin\{(?:tikzpicture|pgfpicture|forest|tabular|tabularx|longtable|array|tcolorbox|center|enumerate|itemize|align\*?|gather\*?|cases)\}/i.test(
      code
    )
  ) {
    code = `\\begin{tikzpicture}[>=stealth,line join=round,line cap=round]\n${code}\n\\end{tikzpicture}`;
  }

  return code;
}

function buildStandaloneTexDocument(tikzCode: string, customPreamble?: string): string {
  const fixed = sanitizeTikzSnippet(tikzCode);
  if (/\\documentclass\b/i.test(fixed) && /\\begin\{document\}/i.test(fixed)) {
    return fixed;
  }
  const extra = customPreamble?.trim() ? `\n${customPreamble.trim()}\n` : '\n';
  const casioBlock = CASIO_MACRO_DETECT_RE.test(fixed) ? CASIO_FALLBACK_MACROS : '';
  return `\\documentclass[border=2pt,varwidth=40cm]{standalone}
${DEFAULT_PREAMBLE}${casioBlock}${extra}${INTERVAL_MACROS}
\\begin{document}
${fixed}
\\end{document}
`;
}

function namespaceSvg(svgContent: string): string {
  const uid = crypto.randomBytes(4).toString('hex');
  return svgContent
    .replace(/\sid="([^"]+)"/g, ` id="$1-${uid}"`)
    .replace(/xlink:href="#([^"]+)"/g, `xlink:href="#$1-${uid}"`)
    .replace(/\shref="#([^"]+)"/g, ` href="#$1-${uid}"`)
    .replace(/url\(\s*#([^)]+)\s*\)/g, `url(#$1-${uid})`);
}

function parseSvgDimensions(svgContent: string): { width: number; height: number } {
  const vbMatch = svgContent.match(/viewBox="[\d.\-]+\s+[\d.\-]+\s+([\d.]+)\s+([\d.]+)"/i);
  const wAttr = svgContent.match(/\bwidth="([\d.]+)(?:pt|px)?"/i);
  const hAttr = svgContent.match(/\bheight="([\d.]+)(?:pt|px)?"/i);

  const ptToPx = 96 / 72;
  let w = wAttr ? parseFloat(wAttr[1]) : vbMatch ? parseFloat(vbMatch[1]) : 260;
  let h = hAttr ? parseFloat(hAttr[1]) : vbMatch ? parseFloat(vbAttr[2]) : 200;

  if (/\bwidth="[\d.]+pt"/i.test(svgContent)) w *= ptToPx;
  if (/\bheight="[\d.]+pt"/i.test(svgContent)) h *= ptToPx;

  return {
    width: Math.max(48, Math.round(w * 1.35)),
    height: Math.max(48, Math.round(h * 1.35)),
  };
}

const svgCache = new Map<string, { svg: string; width: number; height: number }>();

function buildTexProcessEnv(): NodeJS.ProcessEnv {
  if (!fs.existsSync(TEX_SUPPORT_DIR)) {
    return process.env;
  }
  const existing = process.env.TEXINPUTS ? `${process.env.TEXINPUTS}${path.delimiter}` : '';
  return {
    ...process.env,
    TEXINPUTS: `${TEX_SUPPORT_DIR}${path.delimiter}${existing}`,
  };
}

async function compileTikzToSvg(
  tikzCode: string,
  preamble?: string
): Promise<{ svg: string; width: number; height: number }> {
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

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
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
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function attachTikzRoutes(server: ViteDevServer | PreviewServer): void {
  server.middlewares.use('/api/tikz-health', async (_req, res) => {
    const pdflatexBin = resolveBinary('pdflatex');
    const pdftocairoBin = resolveBinary('pdftocairo');
    sendJson(res, 200, {
      ok: fs.existsSync(pdflatexBin) || pdflatexBin === 'pdflatex',
      pdflatex: pdflatexBin,
      pdftocairo: pdftocairoBin,
      texSupportDir: fs.existsSync(TEX_SUPPORT_DIR) ? TEX_SUPPORT_DIR : null,
    });
  });

  server.middlewares.use('/api/compile-tikz', async (req, res, next) => {
    if (req.method !== 'POST') {
      next();
      return;
    }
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
  });
}

export function tikzCompilerPlugin(): Plugin {
  return {
    name: 'chalkflow-tikz-compiler',
    configureServer(server) {
      attachTikzRoutes(server);
    },
    configurePreviewServer(server) {
      attachTikzRoutes(server);
    },
  };
}
