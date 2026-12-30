export function download(filename: string, json: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename.replace(/[/\\:]/g, '-') });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
