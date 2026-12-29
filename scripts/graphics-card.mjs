// Without these, test browsers draw 3D on the processor: slow, and it brings the machine to a crawl.
export const GRAPHICS_CARD =
  process.platform === 'win32'
    ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--enable-unsafe-swiftshader'];
