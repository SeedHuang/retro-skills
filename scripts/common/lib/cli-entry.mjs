// 项目命令的 --help 入口：只在直接执行且带 --help 时打印 spec help。
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args';
import { renderHelp } from '@seedhuang/retro-skills-utils/cli/help';

export function maybePrintHelp(spec, importMetaUrl, argv = process.argv.slice(2)) {
  if (!isMainModule(importMetaUrl) || !argv.includes('--help')) return false;
  console.log(renderHelp(spec));
  return true;
}
