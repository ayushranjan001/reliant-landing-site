import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, MessageCircle, Search, ShieldCheck, Sparkles, Target, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { faculty } from '../data/faculty';
import { learningPaths } from '../data/marketplace';

const iconMap = { BookOpen, GraduationCap, Target, Sparkles };

const highlights = [
  ['1:1', 'Personalised attention'],
  ['Patna', 'Local home tuition focus'],
  ['Free', 'Demo class request'],
  ['Managed', 'Coordinated by Reliant'],
];

const steps = [
  ['01', 'Share your requirement', 'Tell us the student’s class, subjects, preferred timing and locality in Patna.'],
  ['02', 'Get matched by Reliant', 'We connect you with available teaching faculty based on your goals and schedule.'],
  ['03', 'Start with a demo', 'Confirm the fit first with a demo session before committing to regular classes.'],
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-brand-950 pt-28 text-white sm:pt-32">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_18%,rgba(245,158,11,.20),transparent_27%),radial-gradient(circle_at_12%_70%,rgba(59,130,246,.18),transparent_30%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:pb-24 lg:pt-10">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm font-bold text-accent-300 backdrop-blur">
              <Sparkles size={15} /> Managed home tuition in Patna
            </div>
            <h1 className="mt-6 max-w-4xl font-display text-5xl font-bold tracking-[-.06em] sm:text-6xl lg:text-7xl">
              Find the right teacher. <span className="text-accent-400">Build the right future.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-white/65 sm:text-xl">
              Reliant India connects parents and students with teaching faculty in Patna for home and online tuition — managed end to end so learning stays consistent.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/contact" className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent-500 px-6 py-3.5 font-bold text-brand-950 shadow-xl shadow-accent-500/20 hover:bg-accent-400">
                Book a Free Demo <ArrowRight size={18} />
              </Link>
              <Link to="/find-students" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-6 py-3.5 font-bold text-white hover:bg-white/15">
                I’m a Teacher <ArrowRight size={18} />
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-white/55">
              <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-accent-400" /> Home & online tuition</span>
              <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-accent-400" /> Patna locality coverage</span>
              <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-accent-400" /> Managed matching</span>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.1 }} className="relative mx-auto w-full max-w-xl">
            <div className="absolute -inset-5 rounded-[2.5rem] bg-brand-700/30 blur-2xl" />
            <div className="relative rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl backdrop-blur-xl sm:p-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.16em] text-white/40">How Reliant works</p>
                  <p className="mt-1 font-display font-bold">From requirement to demo class</p>
                </div>
                <span className="rounded-full bg-accent-400/15 px-3 py-1 text-xs font-bold text-accent-300">Patna</span>
              </div>
              <div className="mt-5 grid gap-3">
                {steps.map(([num, title, copy]) => (
                  <div key={num} className="flex gap-4 rounded-2xl border border-white/10 bg-brand-900/70 p-4">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-500/20 font-display text-sm font-bold text-accent-300">
                      {num}
                    </span>
                    <div>
                      <p className="font-bold text-white">{title}</p>
                      <p className="mt-1 text-sm leading-6 text-white/60">{copy}</p>
                    </div>
                  </div>
                ))}
              </div>
              <Link to="/contact" className="mt-4 flex items-center justify-between rounded-2xl bg-white p-4 font-bold text-brand-950 transition hover:bg-paper">
                <span className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-100 text-brand-700">
                    <MessageCircle size={18} />
                  </span>
                  <span>
                    <span className="block text-sm">Need a tutor in Patna?</span>
                    <span className="block text-xs font-semibold text-slate-500">Request a callback or WhatsApp us</span>
                  </span>
                </span>
                <ArrowRight size={18} className="text-brand-700" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="border-b border-brand-100 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-brand-100 px-4 sm:grid-cols-4 sm:px-6 lg:px-8">
          {highlights.map(([value, label]) => (
            <div key={label} className="px-4 py-7 text-center sm:py-9">
              <p className="font-display text-2xl font-extrabold text-brand-950 sm:text-3xl">{value}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500 sm:text-sm">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="max-w-3xl">
          <p className="text-sm font-bold uppercase tracking-[.18em] text-brand-700">Start here</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-[-.04em] text-brand-950 sm:text-5xl">What are you looking for?</h2>
          <p className="mt-4 text-lg leading-8 text-slate-600">Whether you are a parent looking for reliable support or a teacher open to new students, Reliant helps coordinate the match.</p>
        </div>
        <div className="mt-9 grid gap-5 lg:grid-cols-2">
          <Link to="/find-tutor" className="group rounded-[2rem] bg-brand-950 p-7 text-white shadow-xl shadow-brand-950/10 sm:p-9">
            <div className="flex items-start justify-between">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10"><Search size={24} /></div>
              <ArrowRight className="transition group-hover:translate-x-1" />
            </div>
            <h3 className="mt-10 font-display text-3xl font-bold">I want to learn</h3>
            <p className="mt-3 max-w-lg leading-7 text-white/60">Browse available tutors or send us your class, subject and locality so we can recommend the right fit.</p>
            <span className="mt-7 inline-flex rounded-xl bg-accent-500 px-5 py-3 font-bold text-brand-950">Find a tutor</span>
          </Link>
          <Link to="/find-students" className="group rounded-[2rem] border border-brand-200 bg-white p-7 shadow-xl shadow-brand-950/5 sm:p-9">
            <div className="flex items-start justify-between">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-100 text-brand-700"><Users size={24} /></div>
              <ArrowRight className="text-brand-700 transition group-hover:translate-x-1" />
            </div>
            <h3 className="mt-10 font-display text-3xl font-bold text-brand-950">I want to teach</h3>
            <p className="mt-3 max-w-lg leading-7 text-slate-600">Explore open student tuition requirements or connect with Reliant to get notified about matching assignments in Patna.</p>
            <span className="mt-7 inline-flex rounded-xl bg-brand-950 px-5 py-3 font-bold text-white">Find students</span>
          </Link>
        </div>
      </section>

      <section className="bg-[#efeade]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[.18em] text-brand-700">Learning paths</p>
              <h2 className="mt-2 font-display text-3xl font-bold text-brand-950 sm:text-4xl">Built around real academic goals.</h2>
            </div>
            <Link to="/courses" className="inline-flex items-center gap-2 font-bold text-brand-700">
              Explore all programs <ArrowRight size={17} />
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {learningPaths.map((path) => {
              const Icon = iconMap[path.icon];
              return (
                <Link key={path.label} to="/courses" className="group rounded-3xl border border-brand-100 bg-white p-6 card-shadow transition hover:-translate-y-1">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-100 text-brand-700"><Icon size={22} /></div>
                  <h3 className="mt-6 font-display text-lg font-bold text-brand-950">{path.label}</h3>
                  <p className="mt-1 text-sm text-slate-500">{path.copy}</p>
                  <ArrowRight size={18} className="mt-6 text-brand-700 transition group-hover:translate-x-1" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-[.75fr_1.25fr] lg:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-[.18em] text-brand-700">Reliant faculty</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-[-.04em] text-brand-950 sm:text-5xl">Connect with our teaching faculty.</h2>
            <p className="mt-5 text-lg leading-8 text-slate-600">Reach out directly or request a matched home tutor through Reliant for current subject, class and availability details.</p>
            <Link to="/faculty" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-brand-950 px-5 py-3.5 font-bold text-white">
              View faculty <ArrowRight size={18} />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {faculty.map((teacher, index) => (
              <motion.article
                key={teacher.name}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.06 }}
                className="rounded-3xl border border-brand-100 bg-white p-5 card-shadow"
              >
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-brand-100 font-bold text-brand-800">{teacher.initials}</div>
                <h3 className="mt-4 font-display font-bold text-brand-950">{teacher.name}</h3>
                <p className="mt-1 text-sm font-semibold text-brand-700">{teacher.subject}</p>
                <p className="mt-2 text-xs leading-5 text-slate-500">{teacher.experience}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] bg-brand-950 p-8 text-white sm:p-12 lg:p-16">
          <div className="grid gap-10 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-sm font-bold uppercase tracking-[.18em] text-accent-300">Managed by Reliant</p>
              <h2 className="mt-3 max-w-3xl font-display text-3xl font-bold tracking-[-.04em] sm:text-5xl">Start with a simple conversation about your child’s needs.</h2>
              <p className="mt-4 max-w-2xl text-white/60">Share your class, subjects and locality in Patna. We’ll help coordinate a demo session and ongoing support.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <Link to="/contact" className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent-500 px-6 py-3.5 font-bold text-brand-950">
                Book Free Demo <ArrowRight size={18} />
              </Link>
              <Link to="/faculty" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-6 py-3.5 font-bold text-white">
                <ShieldCheck size={18} /> View Faculty
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
