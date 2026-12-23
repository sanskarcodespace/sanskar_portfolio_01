export const articleWidths = [480, 960, 1440];
export function responsiveImage(src: string, sizes: string) {
  return src.startsWith('/api/journal/media/')
    ? {
        srcSet: articleWidths.map((width) => src + '?w=' + width + ' ' + width + 'w').join(', '),
        sizes,
      }
    : {};
}
