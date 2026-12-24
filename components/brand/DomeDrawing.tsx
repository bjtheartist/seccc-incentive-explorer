/** Blue-ink dome from the 1909 Plan of Chicago. The image tone matches the ground it sits on. */
export function DomeDrawing({ tone }: { tone: "navy" | "paper" }) {
  return (
    <div
      role="img"
      aria-label="1909 drawing of a domed civic center proposed for Chicago, in blue ink"
      className="facade-dome"
      style={{ backgroundImage: `url('/facade/dome-${tone}.webp')` }}
    />
  );
}
