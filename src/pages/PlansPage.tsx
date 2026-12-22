
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/lib/constants'
import { BRAND_LOGO_SRC } from './landingImages'
import '@/plans.css'

const FEATURES = [
  {
    number: '02',
    title: 'Advanced Analytics',
    description:
      'Go beyond your score. Understand accuracy, speed, strengths and weaknesses.',
    keyword: 'ANALYZE',
    icon: '◉',
  },
  {
    number: '03',
    title: 'AI Insights',
    description:
      'Get intelligent performance insights that help you identify exactly where to focus.',
    keyword: 'IMPROVE',
    icon: '✦',
  },
  {
    number: '04',
    title: 'Full Mock Exams',
    description:
      'Experience realistic exam conditions with full-length premium mock tests.',
    keyword: 'PERFORM',
    icon: '↗',
  },
]

const FAQ_ITEMS = [
  {
    question: 'Can I cancel anytime?',
    answer:
      'Yes. You can cancel your Premium subscription at any time. Your access will continue until the end of your current billing period.',
  },
  {
    question: 'What does Premium unlock?',
    answer:
      'Premium unlocks unlimited practice, advanced analytics, AI-powered insights and full-length mock exams.',
  },
  {
    question: 'Can I switch between plans?',
    answer:
      'Yes. You can change your subscription plan whenever your learning needs change. Available options depend on your current subscription.',
  },
]

function PlansFAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  return (
    <section className="plans-faq" id="faq">
      <div className="plans-faq-inner">
        <div className="plans-faq-heading">
          <span className="plans-faq-label">06 / FAQ</span>
          <span className="plans-faq-dot" />

          <h2>QUESTIONS?</h2>
        </div>

        <div className="plans-faq-list">
          {FAQ_ITEMS.map((item, index) => (
            <div className="plans-faq-item" key={item.question}>
              <button
                className="plans-faq-question"
                type="button"
                aria-expanded={openIndex === index}
                onClick={() =>
                  setOpenIndex(
                    openIndex === index ? null : index
                  )
                }
              >
                <span>{item.question}</span>

                <span className="plans-faq-toggle">
                  {openIndex === index ? '−' : '+'}
                </span>
              </button>

              {openIndex === index && (
                <div className="plans-faq-answer">
                  <p>{item.answer}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function PlansPage() {
  return (
    <div className="plans-page">
      {/* NAVBAR */}
      <header className="plans-navbar">
        <Link to="/" className="plans-brand">
          <img src={BRAND_LOGO_SRC} alt="Heftin logo" />
          <span>HEFTIN</span>
        </Link>

        <nav>
         <a href="#plans">Plans</a>
         <a href="#features">Features</a>
         <a href="#faq">FAQ</a>
        </nav>

        <Link to={ROUTES.SIGNUP} className="plans-nav-cta">
          Get Premium ↗
        </Link>
      </header>

      <main>
        {/* PREMIUM HERO SECTION */}
        <section className="plans-hero">
          <div className="plans-eyebrow">
            <span /> HEFTIN ACADEMY / PREMIUM
          </div>

          <div className="plans-headline">
            <h1>
              UNLOCK YOUR
              <br />
              <span>NEXT LEVEL.</span>
            </h1>

            <div className="premium-access">
              ✦ PREMIUM
              <small>ACCESS</small>
            </div>
          </div>

          <p className="plans-description">
            Unlimited practice. Deeper insights. Smarter preparation.
            <br />
            Everything you need to perform at your best.
          </p>

          <div className="plans-actions">
            <Link
              to={ROUTES.SIGNUP}
              className="plans-primary-btn"
            >
              GO PREMIUM ↗
            </Link>

            <a href="#features" className="plans-explore-btn">
              EXPLORE ↓
            </a>
          </div>

          <div className="plans-saving">
            <strong>30%</strong>
            <small>SAVE YEARLY</small>
          </div>
        </section>

        {/* FEATURES SECTION */}
        <section className="plans-features" id="features">
          <div className="plans-features-inner">
            {FEATURES.map((feature) => (
              <article
                className="plans-feature-row"
                key={feature.number}
              >
                <div className="plans-feature-index">
                  <div className="plans-feature-icon">
                    {feature.icon}
                  </div>

                  <span>{feature.number}</span>
                </div>

                <div className="plans-feature-content">
                  <h2>{feature.title}</h2>
                  <p>{feature.description}</p>
                </div>

                <div
                  className="plans-feature-keyword"
                  aria-hidden="true"
                >
                  {feature.keyword}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* FAQ SECTION */}
        <PlansFAQ />
      </main>
    </div>
  )
}
