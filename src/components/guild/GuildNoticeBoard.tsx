import {
  RecruitmentAction,
} from '../recruitment/RecruitmentAction.tsx'
import './GuildNoticeBoard.scss'

export function GuildNoticeBoard() {
  return (
    <section
      className="guild-notice-board"
      aria-labelledby="guild-notice-heading"
    >
      <div className="guild-notice-board__label">
        <p className="section-kicker">Guild Notice</p>
        <h2 id="guild-notice-heading">隊伍布告欄</h2>
      </div>

      <div className="guild-notice-board__recruitment">
        <RecruitmentAction />
      </div>

      <blockquote className="guild-notice-board__message">
        <span aria-hidden="true">“</span>
        <p>先把人找齊。其餘的路上再說。</p>
        <footer>臨時冒險團守則</footer>
      </blockquote>
    </section>
  )
}
