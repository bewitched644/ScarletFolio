import { useLauncherStore } from "../store/launcher";
import { Icon } from "./Icon";

const PROJECT_FACTS = [
  ["核心底座", "ScarletNX 自维护 NX-only 构建"],
  ["启动器", "Tauri 2 + React 19 独立绘本入口"],
  ["已接入", "书页预热、存档备份、图形设置与自定义输入"],
  ["版权边界", "不含游戏本体、密钥与 recompiled 产物，请自备合法文件"],
] as const;

const SUPPORT_NOTES = [
  "如果有问题，请通过微信或 QQ 交流群联系。",
  "B站是唯一官方频道，本项目没有在其他任何平台发布。",
  "本项目免费，如果有人倒卖请举报。",
  "如果给你带来乐趣，可以支持。",
] as const;

export function AboutPage() {
  const setPage = useLauncherStore((state) => state.setPage);
  const setActiveMenu = useLauncherStore((state) => state.setActiveMenu);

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
          <Icon name="back" size={15} /> 返回
        </button>
        <div>
          <span>Afterword</span>
          <h2>卷末手记</h2>
        </div>
      </header>

      <div className="about-doc__body">
        <section className="about-doc__block">
          <span className="about-doc__kicker">关于项目</span>
          <h3>一本慢慢装订起来的故事书</h3>
          <p className="about-doc__lead">
            ScarletFolio 是基于 ScarletNX 架构开发的《Bayonetta Origins: Cereza and the Lost Demon》Windows
            适配与启动器项目，把运行、设置、存档与自定义输入装进同一个绘本风入口。
          </p>
          <div className="about-doc__facts">
            {PROJECT_FACTS.map(([label, value]) => (
              <p key={label}>
                <b>{label}：</b>
                <span>{value}</span>
              </p>
            ))}
          </div>
        </section>

        <section className="about-doc__block about-doc__block--author">
          <span className="about-doc__kicker">作者与支持</span>
          <figure className="about-doc__author-banner">
            <img src="/about-author-card.svg" alt="作者旧时尘与土的 ScarletFolio 作者名片" draggable={false} />
          </figure>
          <div className="about-doc__contacts">
            <p>
              <span>作者</span>
              <b>旧时尘与土</b>
            </p>
            <p>
              <span>微信</span>
              <b>tianyu-game</b>
            </p>
            <p>
              <span>QQ 交流群</span>
              <b>362857148</b>
            </p>
          </div>
          <div className="about-doc__notes">
            {SUPPORT_NOTES.map((note) => (
              <p key={note}>
                <i aria-hidden="true">✦</i>
                <span>{note}</span>
              </p>
            ))}
          </div>
        </section>

        <p className="about-doc__license">
          <Icon name="shield" size={14} />
          <span>ScarletNX 与自维护代码：GPL-3.0-or-later · 游戏内容归各自权利人所有。</span>
        </p>
      </div>
    </div>
  );
}
