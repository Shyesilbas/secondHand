import { buttonClasses } from './buttonStyles.js';

const Button = ({ variant = 'primary', size = 'md', type = 'button', className = '', ...props }) => (
  <button type={type} className={`${buttonClasses(variant, size)} ${className}`} {...props} />
);

export default Button;
