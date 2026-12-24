/** width of a road in metres */
export const roadW = t => { if (+t.width) return Math.min(24, +t.width); const l = +t.lanes; const h = t.highway; if (h === 'service') return l ? l * 3 : 3.6; if (h === 'living_street') return 5; if (h === 'residential') return l ? Math.max(5.5, l * 3) : 6.5; return (l || 2) * 3.15 + .7; };
