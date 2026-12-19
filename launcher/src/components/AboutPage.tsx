import { useLauncherStore } from "../store/launcher";
import { useCopy } from "../useCopy";
import { Icon } from "./Icon";

export function AboutPage() {
  const setPage = useLauncherStore((state) => state.setPage);
  const setActiveMenu = useLauncherStore((state) => state.setActiveMenu);
  const copy = useCopy();
  const text = copy.about;

  return (
    <div className="about-doc">
      <header className="about-doc__header">
        <button
          type="button"
          className="back-chip"
          onClick={() => {
            setPage("menu");
            setActiveMenu("continue");
          }}
        >
          <Icon name="back" size={15} /> {copy.common.back}
        </button>
        <div>
          <span>{text.eyebrow}</span>
          <h2>{text.title}</h2>
        </div>
      </header>

      <div className="about-doc__body">
        <section className="about-doc__block">
          <span className="about-doc__kicker">{text.aboutProject}</span>
          <h3>{text.heading}</h3>
          <p className="about-doc__lead">{text.lead}</p>
          <div className="about-doc__facts">
            {text.facts.map(([label, value]) => (
              <p key={label}>
                <b>{label}{copy.about.eyebrow === "Colophon" ? ": " : "："}</b>
                <span>{value}</span>
              </p>
            ))}
          </div>
        </section>

        <section className="about-doc__block about-doc__block--author">
          <span className="about-doc__kicker">{text.authorSupport}</span>
          <figure className="about-doc__author-banner">
            <img src="/about-author-card.svg" alt={text.authorAlt} draggable={false} />
          </figure>
          <div className="about-doc__contacts">
            <p>
              <span>{text.authorLabel}</span>
              <b>旧时尘与土</b>
            </p>
            <p>
              <span>{text.wechatLabel}</span>
              <b>tianyu-game</b>
            </p>
            <p>
              <span>{text.qqLabel}</span>
              <b>362857148</b>
            </p>
          </div>
          <div className="about-doc__notes">
            {text.notes.map((note) => (
              <p key={note}>
                <i aria-hidden="true">✦</i>
                <span>{note}</span>
              </p>
            ))}
          </div>
        </section>

        <p className="about-doc__license">
          <Icon name="shield" size={14} />
          <span>{text.license}</span>
        </p>
      </div>
    </div>
  );
}
