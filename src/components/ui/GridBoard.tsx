/** 모눈 배경 보드: 모든 페이지의 바깥 틀 */
export default function GridBoard({ wide, children }: { wide?: boolean; children: React.ReactNode }) {
  return (
    <div className="page">
      <div className={wide ? "board wide" : "board"}>{children}</div>
    </div>
  );
}
