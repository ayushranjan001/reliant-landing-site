import { motion } from 'framer-motion';
import { ArrowRight, Quote, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import SectionHeading from '../components/SectionHeading';
import { testimonials } from '../data/testimonials';

export default function Testimonials() {
  return (
    <section className="pt-32 sm:pt-36">
      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        <SectionHeading
          eyebrow="Testimonials"
          title="Real stories from parents and students."
          copy="We only publish approved reviews from families and students who have worked with Reliant India."
        />
        {testimonials.length === 0 ? (
          <div className="mt-10 rounded-[2rem] border border-brand-100 bg-white p-10 text-center card-shadow">
            <Quote size={28} className="mx-auto text-accent-500" />
            <h3 className="mt-4 font-display text-2xl font-bold text-brand-950">Verified reviews coming soon</h3>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-7 text-slate-600">
              We do not publish placeholder or invented testimonials. Approved feedback from Reliant India families will be shared here.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-xl bg-accent-500 px-5 py-3 text-sm font-bold text-brand-950"
              >
                Book a free demo class <ArrowRight size={16} />
              </Link>
              <Link
                to="/faculty"
                className="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-paper px-5 py-3 text-sm font-bold text-brand-900"
              >
                Meet our faculty
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {testimonials.map((item, index) => (
              <motion.article
                key={item.name}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05 }}
                className="rounded-[2rem] border border-brand-100 bg-white p-7 card-shadow"
              >
                <div className="flex items-center justify-between">
                  <Quote className="text-accent-500" />
                  <div className="flex gap-1 text-accent-500">
                    {Array.from({ length: item.rating }).map((_, i) => (
                      <Star key={i} size={15} fill="currentColor" />
                    ))}
                  </div>
                </div>
                <blockquote className="mt-6 text-lg leading-8 text-brand-950">“{item.quote}”</blockquote>
                <div className="mt-7 flex items-center gap-3">
                  {item.image && <img src={item.image} loading="lazy" alt="" className="h-12 w-12 rounded-full object-cover" />}
                  <div>
                    <p className="font-bold">{item.name}</p>
                    <p className="text-sm text-slate-500">{item.role}</p>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
