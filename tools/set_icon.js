// 리눅스에서 빌드해도 게임 실행 파일(exe)에 아이콘과 이름이 들어가도록 직접 써 넣는다
const fs = require('fs'), path = require('path');
exports.default = async ctx => {
  if (ctx.electronPlatformName !== 'win32') return;
  const R = require(require.resolve('resedit', { paths: [process.cwd()] }));
  const exe = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.exe'), pe = R.NtExecutable.from(fs.readFileSync(exe)), res = R.NtExecutableResource.from(pe);
  const ico = R.Data.IconFile.from(fs.readFileSync(path.join(process.cwd(), 'build', 'icon.ico'))), g = R.Resource.IconGroupEntry.fromEntries(res.entries)[0];
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g ? g.id : 1, g ? g.lang : 1033, ico.icons.map(i => i.data));
  const v = R.Resource.VersionInfo.fromEntries(res.entries)[0]; if (v) { for (const l of v.getAllLanguagesForStringValues()) v.setStringValues(l, { FileDescription: 'hedĕra', ProductName: 'hedĕra' }); v.outputToResourceEntries(res.entries); }
  res.outputResource(pe); fs.writeFileSync(exe, Buffer.from(pe.generate()));
};
