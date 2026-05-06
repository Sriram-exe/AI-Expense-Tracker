import { useState, FormEvent, ChangeEvent } from 'react';

interface LoginFormProps {
  onSubmit: (email: string, password: string) => Promise<void>;
  loading?: boolean;
}

interface ValidationErrors {
  email?: string;
  password?: string;
}

export default function LoginForm({ onSubmit, loading = false }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState('');
  const [touched, setTouched] = useState({
    email: false,
    password: false,
  });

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

  // Password validation (basic check for login)
  const validatePassword = (pwd: string): string | null => {
    if (!pwd) {
      return 'Password is required';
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
    setPassword(e.target.value);
    if (touched.password) {
      const passwordError = validatePassword(e.target.value);
      setValidationErrors({
        ...validationErrors,
        password: passwordError || undefined,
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
    });

    // Validate form
    if (!validateForm()) {
      return;
    }

    try {
      await onSubmit(email, password);
    } catch (err) {
      // Error handling for invalid credentials (Requirement 11.5)
      if (err instanceof Error) {
        setApiError(err.message);
      } else {
        setApiError('An unexpected error occurred');
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* API Error Message - Displays invalid credentials error (Requirement 11.5) */}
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
          autoComplete="current-password"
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
          aria-describedby={touched.password && validationErrors.password ? 'password-error' : undefined}
        />
        {touched.password && validationErrors.password && (
          <p id="password-error" className="mt-1 text-sm text-red-600" role="alert">
            {validationErrors.password}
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
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </div>
    </form>
  );
}
