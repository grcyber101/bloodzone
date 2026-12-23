// RGB stores coverage of primary, secondary and paper. Unprinted pixels stay ink black.
export function inkMatrix(a: string, b: string) {
  const rgb = (hex: string, i: number) => parseInt(hex.slice(1 + 2*i, 3 + 2*i), 16);
  return [12, 8, 17].flatMap((ink, i) =>
    [rgb(a,i)-ink, rgb(b,i)-ink, [255,239,198][i]-ink, 0, ink].map(n => n/255))
    .concat([0,0,0,1,0]).join(" ");
}
