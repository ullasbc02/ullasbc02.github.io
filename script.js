const header = document.querySelector('[data-header]')
const progress = document.querySelector('#scroll-progress')
const menuToggle = document.querySelector('.menu-toggle')
const nav = document.querySelector('.site-nav')
const closeMenu = () => {
  nav.classList.remove('is-open')
  menuToggle.setAttribute('aria-expanded', 'false')
  menuToggle.setAttribute('aria-label', 'Open navigation menu')
}

menuToggle.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open')
  menuToggle.setAttribute('aria-expanded', String(open))
  menuToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu')
})
header.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu))

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu()
})

const filterButtons = document.querySelectorAll('.filter-button')
const projects = document.querySelectorAll('.project-card')
filterButtons.forEach((button) => {
  button.setAttribute('aria-pressed', String(button.classList.contains('is-active')))
  button.addEventListener('click', () => {
    const filter = button.dataset.filter
    filterButtons.forEach((item) => {
      const active = item === button
      item.classList.toggle('is-active', active)
      item.setAttribute('aria-pressed', String(active))
    })
    projects.forEach((project) => {
      const categories = project.dataset.category.split(' ')
      const hidden = filter !== 'all' && !categories.includes(filter)
      project.classList.toggle('is-hidden', hidden)
    })
    refreshJourney()
  })
})

projects.forEach(project => {
  const details = document.createElement('details')
  const summary = document.createElement('summary')
  summary.textContent = 'Project details'
  details.append(summary, project.querySelector('p:not(.project-subtitle)'))
  project.append(details)
})

const body = document.body
const motion = body.querySelector('.motion')
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
function setPaused(paused) {
  body.classList.toggle('paused', paused)
  body.classList.toggle('play-motion', !paused)
  motion.title = paused ? 'Play animations' : 'Pause animations'
  motion.setAttribute('aria-label', motion.title)
}
setPaused(reduceMotion.matches)
reduceMotion.addEventListener('change', event => setPaused(event.matches))
motion.addEventListener('click', () => setPaused(!body.classList.contains('paused')))

const entrances = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue
    entry.target.classList.add('arrived')
    entrances.unobserve(entry.target)
  }
})
document.querySelectorAll('.section-heading,.timeline-item,.project-card,.cert-item,.skill-cluster,.education-item,.editorial-section').forEach(el => entrances.observe(el))

// Measure chapter anchors again when filters, details or viewport size change.
const stops = [...header.querySelectorAll('a:not(.brand)')]
const route = document.querySelector('.route')
const caption = document.querySelector('.flight-caption strong')
const dots = stops.map((link,i)=>{
  const dot = document.createElement('a')
  dot.href = link.hash
  dot.title = link.firstChild.textContent.trim()
  dot.setAttribute('aria-label',dot.title)
  route.append(dot)
  return dot
})
let boundaries = [], active = -1, range = 1, queued = false
function refreshJourney() {
  range = Math.max(1, document.documentElement.scrollHeight - innerHeight)
  const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
  boundaries = stops.map((link,i) => i ? document.querySelector(link.hash).offsetTop-inset : 0)
  travel()
}
function travel() {
  queued = false
  const y = Math.min(range,Math.max(0,scrollY))
  const i = boundaries.findLastIndex(value => value <= y + innerHeight*.32)
  const j = boundaries.findLastIndex(value => value <= y)
  const end = boundaries[j+1] ?? range
  const local = (y-boundaries[j])/Math.max(1,end-boundaries[j])
  const position = j+local
  progress.style.width = 100*y/range+'%'
  route.style.setProperty('--position',Math.min(1,position/(stops.length-1)))
  header.classList.toggle('is-scrolled',y>40)
  if(active!==i){
    active=i
    for(const link of [...stops,...dots]){
      if(link.hash===stops[i].hash) link.setAttribute('aria-current','location')
      else link.removeAttribute('aria-current')
    }
    caption.textContent='0'+(i+1)+' / '+dots[i].title
  }
  window.dispatchEvent(new CustomEvent('flight',{detail:{position,y}}))
}
function step(delta){
  dots[(active+delta+stops.length)%stops.length].click()
}
document.querySelector('.prev').onclick=()=>step(-1)
document.querySelector('.next').onclick=()=>step(1)
motion.addEventListener('click', travel)
reduceMotion.addEventListener('change',travel)
window.addEventListener('scroll',()=>{
  if(!queued) requestAnimationFrame(travel)
  queued=true
},{passive:true})
window.addEventListener('resize',refreshJourney)
new ResizeObserver(refreshJourney).observe(document.querySelector('main'))
refreshJourney()
