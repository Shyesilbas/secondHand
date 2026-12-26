/** One block of a checkout step: a line above, a title with an optional action, then the content. */
const CheckoutSection = ({ title, action, children }) => (
  <section className="border-t border-border-light py-7">
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="text-xl font-semibold tracking-tight text-text-primary">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

export default CheckoutSection;
