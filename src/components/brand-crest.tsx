import crest from "@/assets/skapare-crest-complete.png.asset.json";

/** The supplied Skapare crest accompanies the WORKVUE product name. */
export function BrandCrest({ className }: { className?: string }) {
  return <img src={crest.url} alt="Skapare Group crest" width={64} height={64} className={className} />;
}