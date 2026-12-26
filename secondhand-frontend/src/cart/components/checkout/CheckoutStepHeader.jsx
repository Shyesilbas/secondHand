/** Title of a checkout step; it is the page's h1. */
const CheckoutStepHeader = ({ title, description }) => (
  <div className="pb-7">
    <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">{title}</h1>
    {description && <p className="mt-2 max-w-prose text-base text-text-secondary">{description}</p>}
  </div>
);

export default CheckoutStepHeader;
