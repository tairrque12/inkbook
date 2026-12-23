export function PaymentGrid({ artistName = "Your artist" }: { artistName?: string }) {
  return (
    <p className="border-t border-line pt-5 text-[15px] leading-relaxed text-graphite">
      <strong className="font-semibold text-ink">Deposits.</strong> Nothing is charged when you send a request. Once
      you accept an offer, {artistName} shares a deposit link on your request page, and the deposit comes off your final
      total.
    </p>
  );
}
