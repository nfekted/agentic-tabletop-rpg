import { useRef } from 'react'
import { gsap, semMovimento, useGSAP } from '@/lib/animacao'
import { cn } from '@/lib/utils'

// Dado rolando enquanto a IA pensa.
export function D20({ className }: { className?: string }) {
  const dado = useRef<SVGSVGElement>(null)
  const numero = useRef<SVGTextElement>(null)

  useGSAP(() => {
    if (semMovimento()) return
    gsap.to(dado.current, {
      rotation: 360, transformOrigin: '50% 50%', duration: 0.9, ease: 'back.inOut(1.6)', repeat: -1, repeatDelay: 0.2,
      onRepeat: () => { numero.current!.textContent = String(gsap.utils.random(1, 20, 1)) },
    })
  })

  return (
    <svg ref={dado} viewBox="0 0 24 24" className={cn('size-6 shrink-0', className)} fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden>
      <path d="M12 1 22 6.5v11L12 23 2 17.5v-11Z" />
      <path d="M12 5.5 18.5 16h-13ZM12 1v4.5M22 6.5 18.5 16M2 6.5 5.5 16M18.5 16 12 23 5.5 16" opacity="0.55" />
      <text ref={numero} x="12" y="14.6" textAnchor="middle" fontSize="7" fontWeight="700" stroke="none" fill="currentColor">20</text>
    </svg>
  )
}
