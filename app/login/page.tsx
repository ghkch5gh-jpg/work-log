import LoginForm from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-slate-900">디자인사업부 업무일지</h1>
          <p className="mt-2 text-sm text-slate-600">
            이메일로 로그인하여 시작하세요
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
