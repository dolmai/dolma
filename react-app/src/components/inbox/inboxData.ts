export type Conv = {
  id: number | string;
  customer_name: string;
  customer_username?: string;
  status: string;
  unread_count: number;
  last_message?: string;
  last_message_at?: string;
  needs_reply?: boolean;
};
export type Msg = {
  id: number | string;
  direction: string;
  body?: string;
  kind?: string;
  mime_type?: string;
  created_at: string;
};
export type Stats = { needs_reply?: number; open?: number; closed?: number; total?: number };

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData?: string;
        ready?: () => void;
        expand?: () => void;
        colorScheme?: string;
        themeParams?: Record<string, string>;
        onEvent?: (name: string, callback: () => void) => void;
        setHeaderColor?: (value: string) => void;
        setBackgroundColor?: (value: string) => void;
      };
    };
  }
}

export const demoItems: Conv[] = [
  {
    id: 11,
    customer_name: "أم علي",
    status: "open",
    unread_count: 2,
    last_message: "أريد أعرف شنو صار على طلبي؟",
    last_message_at: new Date().toISOString(),
    needs_reply: true,
  },
  {
    id: 12,
    customer_name: "سارة محمد",
    status: "open",
    unread_count: 0,
    last_message: "شكراً، وصل الطلب",
    last_message_at: new Date(Date.now() - 3600000).toISOString(),
    needs_reply: false,
  },
  {
    id: 13,
    customer_name: "نور",
    status: "closed",
    unread_count: 0,
    last_message: "عندي استفسار عن الأسعار",
    last_message_at: new Date(Date.now() - 7200000).toISOString(),
    needs_reply: false,
  },
];

export const time = (value?: string): string =>
  value ? new Date(value).toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" }) : "";
