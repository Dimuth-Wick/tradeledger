/** The Binance mark (shape from Simple Icons, CC0), in Binance yellow. */
export default function BinanceLogo({ size = 18 }: { size?: number }) {
  return (
    <svg
      className="binance-logo"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <path d="M16.624 13.92l2.718 2.715-7.353 7.353-7.353-7.352 2.717-2.716 4.636 4.66 4.635-4.66zm4.637-4.637L24 12l-2.715 2.716L18.568 12l2.693-2.717zm-9.272.001l2.716 2.691-2.716 2.718L9.272 12l2.717-2.716zm-9.272-.001L5.409 12l-2.692 2.692L0 12l2.716-2.717zM11.989.012l7.353 7.329-2.718 2.715-4.635-4.636-4.636 4.66-2.717-2.716L11.989.012z" />
    </svg>
  );
}
