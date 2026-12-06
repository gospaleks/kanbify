import { Link } from 'react-router-dom';

import RegisterForm from './components/RegisterForm';

const RegisterPage = () => {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          Create your account
        </h1>
        <p className="text-muted-foreground">
          Already have one?{' '}
          <Link
            to="/login"
            className="text-foreground hover:text-primary font-medium underline underline-offset-4"
          >
            Log in
          </Link>
        </p>
      </div>

      <RegisterForm />
    </div>
  );
};

export default RegisterPage;
