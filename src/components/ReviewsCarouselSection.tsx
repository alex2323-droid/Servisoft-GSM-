import React, { useEffect, useState } from 'react';
import { Star, ChevronLeft, ChevronRight, MessageSquarePlus, Edit3 } from 'lucide-react';
import { CustomerReviewRecord } from '../utils/catalogLogic';

interface ReviewsCarouselSectionProps {
  reviews: CustomerReviewRecord[];
  isAdminAccount: boolean;
  onOpenAdminReviews?: () => void;
}

export const ReviewsCarouselSection: React.FC<ReviewsCarouselSectionProps> = ({
  reviews,
  isAdminAccount,
  onOpenAdminReviews,
}) => {
  const publicReviews = reviews.filter((r) => r.isPublic !== false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const total = publicReviews.length;

  useEffect(() => {
    if (activeIndex >= total && total > 0) {
      setActiveIndex(0);
    }
  }, [total, activeIndex]);

  useEffect(() => {
    if (total <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, 6000);
    return () => clearInterval(timer);
  }, [total, isPaused]);

  if (total === 0) return null;

  const avgRating = (
    publicReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / total
  ).toFixed(1);

  const visibleCards: CustomerReviewRecord[] = [];
  const countToShow = Math.min(3, total);
  for (let offset = 0; offset < countToShow; offset++) {
    visibleCards.push(publicReviews[(activeIndex + offset) % total]);
  }

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % total);
  };

  return (
    <section
      id="comentarios-clientes"
      aria-labelledby="reviews-carousel-heading"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="py-16 lg:py-20 bg-[#080914] border-t border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#9BA7FF] tabular-nums">
              <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span>{avgRating} / 5.0</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{total} valoraciones publicadas</span>
              <span aria-hidden="true">·</span>
              <span>Reseñas tras compra y referencias editables</span>
            </div>
            <h2
              id="reviews-carousel-heading"
              className="text-2xl sm:text-3xl font-extrabold text-white tracking-[-0.02em]"
            >
              Opiniones de técnicos y clientes
            </h2>
            <p className="text-sm sm:text-base text-[#E5E7EB]/75 leading-relaxed">
              Comentarios enviados después de adquirir una licencia o servicio remoto. Puedes
              calificar tu pedido al finalizar tu solicitud o desde el apartado Mis Pedidos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isAdminAccount && onOpenAdminReviews && (
              <button
                type="button"
                onClick={onOpenAdminReviews}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-colors cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>Editar comentarios en Panel Admin</span>
              </button>
            )}

            {total > 1 && (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Comentario anterior"
                  className="p-2.5 rounded-xl bg-[#0E1028] hover:bg-[#171A3D] border border-white/15 text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Siguiente comentario"
                  className="p-2.5 rounded-xl bg-[#0E1028] hover:bg-[#171A3D] border border-white/15 text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Carousel Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleCards.map((review, idx) => (
            <article
              key={`${review.id}-${idx}`}
              className="bg-[#0E1028] border border-white/12 rounded-2xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div
                    className="inline-flex items-center gap-1 text-amber-400"
                    aria-label={`Puntuación: ${review.rating} de 5 estrellas`}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= review.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-white/20'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-[#E5E7EB]/60 font-mono tabular-nums">
                    {review.isSample ? 'Comentario de muestra' : review.orderReference}
                  </span>
                </div>

                <p className="text-sm sm:text-base text-[#E5E7EB]/90 leading-relaxed">
                  “{review.comment}”
                </p>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-1">
                <div className="text-sm font-bold text-white truncate">{review.authorName}</div>
                <div className="flex items-center gap-1.5 text-xs text-[#9BA7FF] truncate">
                  <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{review.itemTitle}</span>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Pagination Dots */}
        {total > 1 && (
          <div className="flex items-center justify-center gap-2 pt-1">
            {publicReviews.map((r, i) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setActiveIndex(i)}
                aria-label={`Ir al comentario ${i + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  i === activeIndex ? 'w-7 bg-[#3535D9]' : 'w-2 bg-white/25 hover:bg-white/45'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
