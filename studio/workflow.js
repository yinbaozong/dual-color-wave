import {tr} from './language.js'

const $ = id => document.getElementById(id)
const paneButtons = () => [...$('panes').children]

// The same controls live in both layouts. Keep all user settings on resize.
export function selectPane(name) {
  document.body.dataset.pane = name
  for (const button of paneButtons()) {
    button.setAttribute('aria-pressed', String(button.dataset.pane === name))
  }
  if (matchMedia('(max-width: 920px)').matches) {
    document.querySelector('main').scrollTop = 0
  }
}

export function bindWorkspace(loadModel) {
  for (const button of paneButtons()) button.onclick = () => selectPane(button.dataset.pane)
  $('uploadPhoto').onclick = () => $('image').click()
  $('printJump').onclick = () => {
    selectPane('print')
    $('format').focus({preventScroll:true})
    $('printer').scrollIntoView({block:'start', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
  }

  const prints = [
    {
      src: './print-crew.webp', model: 0,
      alt: ['立式相框上的黑白卡通合照', 'A black and white cartoon crowd printed inside a standing frame'],
      caption: [
        '从眼镜框看到黑色背景，一条条细纹拼出了不同深浅。试印线稿时，先用微凸，让图案落在直立的画芯上。',
        'Look at the outlines of the glasses against the dark background. For drawings, start with Fine Ridge and print with the picture upright.'
      ],
    },
    {
      src: './print-twins.webp', model: 1,
      alt: ['并排的两个笔筒上印着同一张黑白人像', 'Two pen cups with the same portrait side by side'],
      caption: [
        '同一张人像，留意两只笔筒上头发和脸颊之间的灰阶。选柱面环绕，把脸移到正面，接缝留在背后。',
        'Compare the shades between the hair and the cheek on these two cups. Use cylindrical mapping and move the face away from the seam.'
      ],
    },
    {
      src: './print-portrait.webp', model: 0,
      alt: ['竖版相框上一位留胡须的老人肖像', 'A portrait of a man with a mustache on a vertical panel'],
      caption: [
        '观察眉毛的细线和衣领的亮部。竖图可以选「侧放 · 转 90°」，让相框长边接触打印板，印好再转回去。',
        'Look at the fine lines of the eyebrows and the bright shirt. Rotate a portrait 90° to put the long edge on the build plate. Turn it upright after printing.'
      ],
    },
    {
      src: './print-cup.webp', model: 1,
      alt: ['满版笑脸图案环绕在笔筒侧面', 'A pattern of smiling faces wraps around the side of a pen cup'],
      caption: [
        '圆筒转过去，图案还在延伸。重复纹样可以用整圈平铺，预览时转到背面，检查接缝有没有切开主体。',
        'A repeating motif continues around the cup. Try tiled wrapping and turn the preview around to check where the pattern meets at the back.'
      ],
    }
  ]
  const gallery = $('gallery')
  const inspect = $('inspectPhoto')
  function magnifyAt(event) {
    const box = inspect.getBoundingClientRect()
    const x = 100 * (event.clientX - box.left) / box.width
    const y = 100 * (event.clientY - box.top) / box.height
    const clamp = n => Math.max(0, Math.min(100, n))
    $('printPhoto').style.transformOrigin = clamp(x) + '% ' + clamp(y) + '%'
  }
  inspect.onclick = event => {
    if (event.detail && event.target === inspect) magnifyAt(event)
    else $('printPhoto').style.transformOrigin = 'center'
    inspect.setAttribute('aria-pressed', String(inspect.getAttribute('aria-pressed') !== 'true'))
  }
  inspect.onpointermove = event => {
    if (inspect.getAttribute('aria-pressed') === 'true') magnifyAt(event)
  }
  let index = 0
  function selectPrint(next) {
    index = next
    inspect.setAttribute('aria-pressed', 'false')
    const print = prints[index]
    const image = $('printPhoto')
    if (image.getAttribute('src') !== print.src) image.src = print.src
    image.alt = tr(...print.alt)
    $('printStory').textContent = tr(...print.caption)
    $('tryPrint').textContent = print.model === 0
      ? tr('用当前图片试相框', 'Try my image on a frame')
      : tr('用当前图片试笔筒', 'Try my image on a pen cup')
    ;[...$('sampleTabs').children].forEach((button, i) => {
      button.classList.toggle('on', i === index)
      button.setAttribute('aria-pressed', String(i === index))
    })
  }
  ;[...$('sampleTabs').children].forEach((button, i) => { button.onclick = () => selectPrint(i) })
  $('galleryOpen').onclick = () => { selectPrint(index); gallery.showModal() }
  gallery.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return
    event.preventDefault()
    selectPrint((index + (event.key === 'ArrowRight' ? 1 : -1) + prints.length) % prints.length)
    $('sampleTabs').children[index].focus()
  })
  $('tryPrint').onclick = async () => {
    gallery.close()
    await loadModel(prints[index].model)
    selectPane('model')
  }
}

export function printEstimate(layers) {
  const printer = $('format').value === 'generic'
    ? tr('通用', 'Generic')
    : $('machine').selectedOptions[0]?.text || 'Bambu Studio'
  $('profileName').textContent = printer + ' · ' + $('nozzle').value + ' mm'
  const valid = Number.isFinite(layers) && layers >= 2 && +$('first_height').value > 0
  $('estimate').textContent = valid
    ? tr(`${layers} 层 · 预计换色 ${layers - 1} 次`, `${layers} layers · ~${layers - 1} changes`)
    : tr('请核对层高', 'Check layer heights')
  $('printJump').classList.toggle('warn', !valid || $('changes').classList.contains('warn'))
}

// Decode ordinary photos without fetching the Python environment. Canvas observes
// EXIF orientation. Composite onto white before applying Pillow-compatible luma.
export async function localPhoto(file, limit) {
  const img = new Image()
  const url = URL.createObjectURL(file)
  try {
    img.src = url
    await img.decode()
  } catch {
    throw Error(tr('无法读取照片，请尝试 JPG、PNG 或 WebP。', 'Cannot decode this image. Try JPG, PNG or WebP.'))
  } finally {
    URL.revokeObjectURL(url)
  }
  const canvas = document.createElement('canvas')
  // Avoid multiple full-resolution copies of a camera original in RAM, WebGL and
  // the export worker. Retain extra horizontal pixels for panoramic wraps.
  const pixels = matchMedia('(pointer: coarse)').matches ? 8e6 : 16e6
  const ratio = Math.min(1, limit / Math.max(img.naturalWidth, img.naturalHeight),
    Math.sqrt(pixels / (img.naturalWidth * img.naturalHeight)))
  canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio))
  const ctx = canvas.getContext('2d', {alpha:false, willReadFrequently:true})
  if (!ctx) throw Error(tr('请缩小图片后重试。', 'Reduce the image dimensions and try again.'))
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  img.removeAttribute('src')
  for (let y = 0; y < canvas.height; y += 256) {
    const strip = ctx.getImageData(0, y, canvas.width, Math.min(256, canvas.height - y))
    const d = strip.data
    for (let i = 0; i < d.length; i += 4) {
      const gray = (19595 * d[i] + 38470 * d[i + 1] + 7471 * d[i + 2] + 32768) >> 16
      d[i] = d[i + 1] = d[i + 2] = gray
    }
    ctx.putImageData(strip, 0, y)
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  canvas.width = canvas.height = 1
  if (!blob) throw Error(tr('图片太大，请缩小尺寸后重试。', 'Image too large. Reduce its size and try again.'))
  return {blob, scaled: ratio < 1}
}
