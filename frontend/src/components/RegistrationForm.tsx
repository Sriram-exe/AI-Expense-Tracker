import { useState, FormEvent, ChangeEvent } from 'react';

interface RegistrationFormProps {
  onSubmit: (email: string, password: string) => Promise<void>;
  loading?: boolean;
}

interface ValidationErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export default function RegistrationForm({ onSubmit, loading = false }: RegistrationFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState('');
  const [touched, setTouched] = useState({
    email: false,
    password: false,
    confirmPassword: false,
  });

  // Password validation rules
  const validatePassword = (pwd: string): string | null => {
    if (pwd.length < 8) {
      return 'Password must be at least 8 characters';
    }
    if (!/[a-zA-Z]/.test(pwd)) {
      return 'Password must contain at least one letter';
    }
    if (!/\d/.test(pwd)) {
      return 'Password must contain at least one number';
    }
    return null;
  };

  // Email validation
  const validateEmail = (email: string): string | null => {
    if (!email) {
      return 'Email is required';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Please enter a valid email address';
    }
    return null;
  };

  // Validate all fields
  const validateForm = (): boolean => {
    const errors: ValidationErrors = {};

    const emailError = validateEmail(email);
    if (emailError) {
      errors.email = emailError;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      errors.password = passwordError;
    }

    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle field blur to show validation
  const handleBlur = (field: keyof typeof touched) => {
    setTouched({ ...touched, [field]: true });

    // Validate specific field on blur
    const errors: ValidationErrors = { ...validationErrors };

    if (field === 'email') {
      const emailError = validateEmail(email);
      if (emailError) {
        errors.email = emailError;
      } else {
        delete errors.email;
      }
    }

    if (field === 'password') {
      const passwordError = validatePassword(password);
      if (passwordError) {
        errors.password = passwordError;
      } else {
        delete errors.password;
      }
    }

    if (field === 'confirmPassword') {
      if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match';
      } else {
        delete errors.confirmPassword;
      }
    }

    setValidationErrors(errors);
  };

  // Handle email change
  const handleEmailChange = (e: ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    if (touched.email) {
      const emailError = validateEmail(e.target.value);
      setValidationErrors({
        ...validationErrors,
        email: emailError || undefined,
      });
    }
  };

  // Handle password change
  const handlePasswordChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newPassword = e.target.value;
    setPassword(newPassword);

    if (touched.password) {
      const passwordError = validatePassword(newPassword);
      setValidationErrors({
        ...validationErrors,
        password: passwordError || undefined,
      });
    }

    // Also check confirm password if it's been touched
    if (touched.confirmPassword && confirmPassword) {
      setValidationErrors({
        ...validationErrors,
        confirmPassword: newPassword !== confirmPassword ? 'Passwords do not match' : undefined,
      });
    }
  };

  // Handle confirm password change
  const handleConfirmPasswordChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newConfirmPassword = e.target.value;
    setConfirmPassword(newConfirmPassword);

    if (touched.confirmPassword) {
      setValidationErrors({
        ...validationErrors,
        confirmPassword: password !== newConfirmPassword ? 'Passwords do not match' : undefined,
      });
    }
  };

  // Handle form submission
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setApiError('');

    // Mark all fields as touched
    setTouched({
      email: true,
      password: true,
      confirmPassword: true,
    });

    // Validate form
    if (!validateForm()) {
      return;
    }

    try {
      await onSubmit(email, password);
    } catch (err) {
      // Error handling is done by parent component
      // but we can set a generic error here if needed
      if (err instanceof Error) {
        setApiError(err.message);
      } else {
        setApiError('An unexpected error occurred');
      }
    }
  };

  // Password strength indicator
  const getPasswordStrength = (): { strength: string; color: string } => {
    if (!password) return { strength: '', color: '' };

    let strength = 0;
    if (password.length >= 8) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/\d/.test(password)) strength++;
    if (/[^a-zA-Z0-9]/.test(password)) strength++;

    if (strength <= 2) return { strength: 'Weak', color: 'text-red-600' };
    if (strength === 3) return { strength: 'Fair', color: 'text-yellow-600' };
    if (strength === 4) return { strength: 'Good', color: 'text-blue-600' };
    return { strength: 'Strong', color: 'text-green-600' };
  };

  const passwordStrength = getPasswordStrength();

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* API Error Message */}
      {apiError && (
        <div className="rounded-md bg-red-50 p-4" role="alert">
          <p className="text-sm text-red-800">{apiError}</p>
        </div>
      )}

      {/* Email Field */}
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={handleEmailChange}
          onBlur={() => handleBlur('email')}
          className={`input-field ${
            touched.email && validationErrors.email
              ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
              : ''
          }`}
          placeholder="you@example.com"
          aria-invalid={touched.email && !!validationErrors.email}
          aria-describedby={touched.email && validationErrors.email ? 'email-error' : undefined}
        />
        {touched.email && validationErrors.email && (
          <p id="email-error" className="mt-1 text-sm text-red-600" role="alert">
            {validationErrors.email}
          </p>
        )}
      </div>

      {/* Password Field */}
      <div>
        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={handlePasswordChange}
          onBlur={() => handleBlur('password')}
          className={`input-field ${
            touched.password && validationErrors.password
              ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
              : ''
          }`}
          placeholder="••••••••"
          aria-invalid={touched.password && !!validationErrors.password}
          aria-describedby="password-requirements password-error"
        />

        {/* Password Requirements */}
        <div id="password-requirements" className="mt-2 space-y-1">
          <p className="text-xs text-gray-600">Password must contain:</p>
          <ul className="text-xs space-y-1 ml-4">
            <li className={password.length >= 8 ? 'text-green-600' : 'text-gray-500'}>
              {password.length >= 8 ? '✓' : '○'} At least 8 characters
            </li>
            <li className={/[a-zA-Z]/.test(password) ? 'text-green-600' : 'text-gray-500'}>
              {/[a-zA-Z]/.test(password) ? '✓' : '○'} At least one letter
            </li>
            <li className={/\d/.test(password) ? 'text-green-600' : 'text-gray-500'}>
              {/\d/.test(password) ? '✓' : '○'} At least one number
            </li>
          </ul>
        </div>

        {/* Password Strength Indicator */}
        {password && passwordStrength.strength && (
          <p className={`mt-2 text-xs font-medium ${passwordStrength.color}`}>
            Password strength: {passwordStrength.strength}
          </p>
        )}

        {/* Password Validation Error */}
        {touched.password && validationErrors.password && (
          <p id="password-error" className="mt-1 text-sm text-red-600" role="alert">
            {validationErrors.password}
          </p>
        )}
      </div>

      {/* Confirm Password Field */}
      <div>
        <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-1">
          Confirm Password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={handleConfirmPasswordChange}
          onBlur={() => handleBlur('confirmPassword')}
          className={`input-field ${
            touched.confirmPassword && validationErrors.confirmPassword
              ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
              : ''
          }`}
          placeholder="••••••••"
          aria-invalid={touched.confirmPassword && !!validationErrors.confirmPassword}
          aria-describedby={
            touched.confirmPassword && validationErrors.confirmPassword
              ? 'confirm-password-error'
              : undefined
          }
        />
        {touched.confirmPassword && validationErrors.confirmPassword && (
          <p id="confirm-password-error" className="mt-1 text-sm text-red-600" role="alert">
            {validationErrors.confirmPassword}
          </p>
        )}
      </div>

      {/* Submit Button */}
      <div>
        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </div>
    </form>
  );
}
