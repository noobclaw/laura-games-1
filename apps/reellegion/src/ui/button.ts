export const button = (cmd: string, label: string, cls = '', off = false, name = '') =>
  `<button data-act="${cmd}" class="${cls}" ${off ? 'disabled' : ''} ${name ? 'aria-label="' + name + '"' : ''}>${label}</button>`
