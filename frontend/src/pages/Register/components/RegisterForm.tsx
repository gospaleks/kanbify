import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';

import { useRegisterMutation } from '@/mutations/auth/useRegisterMutation';

import {
  registerSchema,
  type RegisterSchemaType,
} from '../schema/register.schema';

import { FieldGroup } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

import FormInput from '@/components/form/FormInput';
import FormPasswordInput from '@/components/form/FormPasswordInput';

const RegisterForm = () => {
  const navigate = useNavigate();

  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      username: '',
      email: '',
      password: '',
    },
  });

  const { mutate, isPending } = useRegisterMutation();

  function onSubmit(data: RegisterSchemaType) {
    mutate(data, {
      onSuccess: () => {
        navigate('/login');
        toast.success('Account created. Log in to continue.');
      },
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <FieldGroup>
        <div className="grid grid-cols-1 items-start gap-7 sm:grid-cols-2 sm:gap-4">
          <FormInput
            control={form.control}
            name="firstName"
            label="First name"
            autoComplete="given-name"
          />

          <FormInput
            control={form.control}
            name="lastName"
            label="Last name"
            autoComplete="family-name"
          />
        </div>

        <FormInput
          control={form.control}
          name="username"
          label="Username"
          autoComplete="username"
          description="Letters, numbers and underscores. Teammates search for it."
        />

        <FormInput
          control={form.control}
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
        />

        <FormPasswordInput
          control={form.control}
          name="password"
          label="Password"
          autoComplete="new-password"
          description="At least 6 characters, with a number, a lowercase and an uppercase letter."
        />

        <Button type="submit" disabled={isPending}>
          {isPending ? <Spinner /> : 'Create account'}
        </Button>
      </FieldGroup>
    </form>
  );
};

export default RegisterForm;
