import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, Send, ShieldCheck } from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';

export const AboutPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-10 space-y-10">
    <header className="border-b border-[#242424] pb-6 space-y-3">
      <div className="text-xs font-semibold text-[#2878FF]">Платформын тухай</div>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
        ӨНӨӨДӨР. — Мэдээллийг олон өнцгөөс.
      </h1>
      <p className="text-base text-[#A0A0A0] leading-relaxed">
        Бид уншигчдад нэг үйл явдлыг зөвхөн ганц хэвлэлийн өнцгөөс бус, дотоод болон олон улсын олон эх сурвалжийн харьцуулалтаар бүрэн дүүрэн ойлгох боломжийг олгохыг зорьдог.
      </p>
    </header>

    <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-2.5">
        <h2 className="text-base font-bold text-[#FFFFFF]">Бие даасан редакци</h2>
        <p className="text-sm text-[#A0A0A0] leading-relaxed">
          ӨНӨӨДӨР. нь баримтад тулгуурласан өөрийн эрэн сурвалжлах, аналитик нийтлэлүүдийг бэлтгэн нийтэлж, нийтийн эрх ашигт хамаарах асуудлуудыг ил тод хүргэнэ.
        </p>
      </div>
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-2.5">
        <h2 className="text-base font-bold text-[#FFFFFF]">Мэдээллийн оюун ухаан</h2>
        <p className="text-sm text-[#A0A0A0] leading-relaxed">
          Ижил үйл явдлын талаарх хэвлэлүүдийн гарчиг, хамрах хүрээний тархалт, орхигдсон сэдэв буюу “Сохор цэг”-ийг нэг дор цэгцлэн харуулна.
        </p>
      </div>
    </section>

    <section className="bg-[#0A0A0A] border border-[#242424] rounded-xl p-6 space-y-3">
      <h2 className="text-base font-bold text-[#FFFFFF]">Прототипийн архитектур ба ил тод байдал</h2>
      <p className="text-sm text-[#A0A0A0] leading-relaxed">
        Энэхүү хувилбар нь бүртгэлгүй унших туршлага болон мэдээллийн харьцуулалтын UI/UX загвар прототип юм. Эх сурвалжийн найдвартай байдлын оноо болон хандлагын байрлал нь жишээ өгөгдөл бөгөөд бодит системд RSS/API интеграци, хиймэл оюуны бүлэглэл болон бие даасан шинжээчдийн судалгаагаар баталгаажиж ажиллана.
      </p>
      <div className="pt-2 flex flex-wrap gap-4 text-xs font-semibold">
        <Link to="/compare" className="text-[#2878FF] hover:underline">
          Нэг үйл явдал — Олон өнцөг үзэх
        </Link>
        <Link to="/sources" className="text-[#2878FF] hover:underline">
          Эх сурвалжийн лавлах
        </Link>
      </div>
    </section>
  </div>
);

export const EditorialPolicyPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-10 space-y-8">
    <header className="border-b border-[#242424] pb-6 space-y-3">
      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF]">
        <ShieldCheck className="w-4 h-4" />
        Сэтгүүл зүйн зарчим
      </div>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
        РЕДАКЦИЙН БОДЛОГО
      </h1>
    </header>

    <div className="space-y-6 text-sm sm:text-base text-[#A0A0A0] leading-relaxed">
      <section className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-2">
        <h2 className="text-lg font-bold text-[#FFFFFF]">1. Хараат бус байдал ба баримт шалгалт</h2>
        <p>
          Аливаа улс төрийн нам, бизнесийн бүлэглэлийн нөлөөнөөс ангид байж, мэдээллийг дор хаяж хоёр бие даасан эх сурвалжаар баталгаажуулан нийтэлнэ.
        </p>
      </section>
      <section className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-2">
        <h2 className="text-lg font-bold text-[#FFFFFF]">2. Олон өнцгийн харьцуулалтын зарчим</h2>
        <p>
          Бид бусад хэвлэлийн мэдээллийг нэгтгэн харуулахдаа тухайн байр суурийг шүүх бус, уншигчид харьцуулах тэнцвэртэй орчныг бүрдүүлэхийг урьтал болгоно.
        </p>
      </section>
      <section className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-2">
        <h2 className="text-lg font-bold text-[#FFFFFF]">3. Алдаа залруулах ил тод горим</h2>
        <p>
          Баримт, тоон мэдээллийн алдаа илэрсэн тохиолдолд нийтлэлийг нэн даруй шинэчилж, өөрчлөлтийн тайлбарыг нийтлэлийн доод хэсэгт нээлттэй тэмдэглэнэ.
        </p>
      </section>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const { showToast } = useNewsStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Мэдээний санал / Эрэн сурвалжлах сэдэв');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      showToast('Зурвасын агуулгаа оруулна уу.', 'error');
      return;
    }
    setSent(true);
    showToast('Таны зурвас амжилттай бүртгэгдлээ (DEMO).', 'success');
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-10 space-y-8">
      <header className="border-b border-[#242424] pb-6 space-y-3">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF]">
          <Mail className="w-4 h-4" />
          Редакцитай холбогдох
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
          ХОЛБОО БАРИХ
        </h1>
        <p className="text-sm text-[#A0A0A0]">
          Мэдээний санал, залруулгын хүсэлт болон хамтын ажиллагааны саналаа илгээнэ үү.
        </p>
      </header>

      {sent ? (
        <div className="bg-[#111111] border border-[#2878FF]/50 rounded-xl p-6 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#2878FF] shrink-0 mt-0.5" />
          <div className="space-y-2 text-sm">
            <div className="font-bold text-[#FFFFFF]">Таны зурвас бүртгэгдлээ</div>
            <p className="text-xs text-[#A0A0A0]">
              Прототипийн горим тул бодит имэйл илгээгдээгүй. Шинэ зурвас бичих бол доорх товчийг дарна уу.
            </p>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setMessage('');
              }}
              className="text-xs font-semibold text-[#2878FF] hover:underline"
            >
              Дахин илгээх
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contact-name" className="block text-xs text-[#A0A0A0] mb-1.5">
                Нэр (Заавал биш)
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Таны нэр"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="block text-xs text-[#A0A0A0] mb-1.5">
                Имэйл (Заавал биш)
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ner@domain.mn"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-subject" className="block text-xs text-[#A0A0A0] mb-1.5">
              Сэдэв
            </label>
            <select
              id="contact-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
            >
              <option>Мэдээний санал / Эрэн сурвалжлах сэдэв</option>
              <option>Баримтын залруулга илгээх</option>
              <option>Эх сурвалж нэмүүлэх хүсэлт</option>
              <option>Хамтын ажиллагаа</option>
            </select>
          </div>

          <div>
            <label htmlFor="contact-msg" className="block text-xs text-[#A0A0A0] mb-1.5">
              Агуулга
            </label>
            <textarea
              id="contact-msg"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Дэлгэрэнгүй мэдээллээ бичнэ үү..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] text-white rounded-lg transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            Зурвас илгээх (Demo)
          </button>
        </form>
      )}
    </div>
  );
};

export const PrivacyPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-10 space-y-6">
    <h1 className="text-3xl font-extrabold text-[#FFFFFF] border-b border-[#242424] pb-4">
      НУУЦЛАЛЫН БОДЛОГО
    </h1>
    <p className="text-sm text-[#A0A0A0] leading-relaxed">
      ӨНӨӨДӨР. нь нийтийн нээлттэй мэдээллийн платформ бөгөөд уншигчаас бүртгэл, утасны дугаар эсвэл хувийн мэдээлэл шаарддаггүй. Таны сэдэв дагах, нийтлэл хадгалах болон сэтгэгдэл, лайкийн төлөв зөвхөн таны өөрийн хөтчийн localStorage болон sessionStorage санах ойд хадгалагдана.
    </p>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-10 space-y-6">
    <h1 className="text-3xl font-extrabold text-[#FFFFFF] border-b border-[#242424] pb-4">
      ҮЙЛЧИЛГЭЭНИЙ НӨХЦӨЛ
    </h1>
    <p className="text-sm text-[#A0A0A0] leading-relaxed">
      Энэхүү платформ дээрх олон эх сурвалжийн харьцуулалт, эх сурвалжийн найдвартай байдлын жишээ оноо болон аналитикийн үзүүлэлтүүд нь UI/UX прототипийн загвар өгөгдөл болно. Уншигчид сэтгэгдэл бичихдээ ёс зүйтэй, хүндэтгэлтэй харилцааг баримтлах үүрэгтэй.
    </p>
  </div>
);
