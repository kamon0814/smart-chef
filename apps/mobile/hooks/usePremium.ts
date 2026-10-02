/** プレミアム状態コンテキストを画面から参照するためのフック。 */
import { usePremiumContext } from "@/contexts/PremiumContext";

export function usePremium() {
  return usePremiumContext();
}
