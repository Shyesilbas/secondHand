const ErrorMessage = ({ message, className = '' }) => {
  if (!message) return null;

  return (
    <div role="alert" className={`mb-6 rounded bg-status-error-bg px-4 py-3 ${className}`}>
      <p className="text-sm text-status-error-text">{message}</p>
    </div>
  );
};

export default ErrorMessage;
