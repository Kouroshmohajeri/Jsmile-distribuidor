export default function Loading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#11183c] text-white">
      <div className="flex flex-col items-center gap-3">
        <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-white/20 border-t-white" />
        <p className="text-sm font-bold text-[#aeb5d0]">Cargando toma de datos...</p>
      </div>
    </main>
  );
}
