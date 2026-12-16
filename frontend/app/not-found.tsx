import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center gap-5 bg-bg text-ink">
      <div className="text-[18px] font-bold">페이지를 찾을 수 없어요</div>
      <p className="text-[14px] text-sub leading-relaxed">
        주소가 잘못되었거나 글이 삭제되었을 수 있어요.
      </p>
      <Link href="/" className="h-12 px-6 inline-flex items-center rounded-md bg-ink text-bg text-[15px] font-semibold">
        홈으로
      </Link>
    </div>
  );
}
