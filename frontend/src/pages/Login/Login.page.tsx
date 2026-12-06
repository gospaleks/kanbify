import { Link } from 'react-router-dom';

import LoginForm from './components/LoginForm';

const LoginPage = () => {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Log in</h1>
        <p className="text-muted-foreground">
          New to Kanbify?{' '}
          <Link
            to="/register"
            className="text-foreground hover:text-primary font-medium underline underline-offset-4"
          >
            Create an account
          </Link>
        </p>
      </div>

      <LoginForm />
    </div>
  );
};

export default LoginPage;
