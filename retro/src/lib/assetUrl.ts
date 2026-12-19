/** 把 public/ 下的静态资源路径拼到当前部署 base 上（例如主站 /retro/ 子路径）。 */
export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, "")}`;
}
