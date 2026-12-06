import { Link, Navigate, Outlet } from 'react-router-dom';

import { useIsAuthenticated } from '@/stores/auth.store';

import Logo from '@/components/common/Logo';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import AuthShowcase from '@/components/auth/AuthShowcase';

const SOURCE_URL = 'https://github.com/gospaleks/kanbify';

const AuthLayout = () => {
  const isAuthenticated = useIsAuthenticated();

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-[26rem_1fr] xl:grid-cols-[34rem_1fr]">
      <div className="flex flex-col gap-12 px-6 py-6 sm:px-12 xl:px-16">
        <header className="flex items-center justify-between gap-4">
          <Link
            to="/login"
            className="flex items-center gap-2.5 rounded-md text-lg font-semibold tracking-tight"
          >
            <Logo alt="" className="h-8 w-auto" />
            Kanbify
          </Link>
          <ThemeToggle />
        </header>

        <main className="flex w-full max-w-sm grow flex-col justify-center">
          <Outlet />
        </main>

        <footer className="text-muted-foreground max-w-sm text-sm/relaxed">
          A student project for the Software Architecture and Design course at
          the Faculty of Electronic Engineering in Niš.{' '}
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground underline underline-offset-4"
          >
            Source on GitHub
          </a>
        </footer>
      </div>

      <AuthShowcase />
    </div>
  );
};

export default AuthLayout;
