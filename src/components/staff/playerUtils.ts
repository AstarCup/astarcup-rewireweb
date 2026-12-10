/** 两名选手是否都已选择且互不相同（创建对战 / 赛程共用的校验） */
export function twoPlayersReady(p1: string, p2: string): boolean {
  return !!p1 && !!p2 && p1 !== p2;
}
