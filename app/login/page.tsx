import { AuthPanel } from "@/components/features/auth/auth-panel";

interface LoginPageProps {
  searchParams: Promise<{ message?: string }>;
}

const messages: Record<string, string> = {
  missing: "請輸入電子郵件及密碼。",
  "sign-in-failed": "登入失敗，請確認帳號與密碼後重試。",
  "sign-in-required": "請先登入以查看健康檔案。",
  "invalid-sign-up": "請輸入有效的電子郵件格式（例如 name@gmail.com）。",
  "sign-up-failed": "註冊失敗，請確認電子郵件格式後重試。",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { message } = await searchParams;
  const initialMessage =
    message && messages[message] ? messages[message] : undefined;

  return <AuthPanel initialMessage={initialMessage} />;
}
