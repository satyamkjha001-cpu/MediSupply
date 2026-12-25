import {
  AuthHeading,
  BackToSignIn,
} from "@/features/auth/components/auth-page";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <div>
      <AuthHeading eyebrow="Reset password" title="Forgot your password?">
        Enter your email address and we will send a link to choose a new one.
      </AuthHeading>
      <ForgotPasswordForm />
      <BackToSignIn />
    </div>
  );
}
