import { writeFileSync, mkdirSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dir = dirname(fileURLToPath(import.meta.url))
const OUT = join(__dir, '../public/vocab-images')
mkdirSync(OUT, { recursive: true })

const WISDOM_HEADERS = {
  'Accept': 'application/json',
  'Origin': 'https://wisdomlugati.uz',
  'Referer': 'https://wisdomlugati.uz/',
  'User-Agent': 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36',
}

const WORDS = [
  'apple','banana','book','house','water','fire','tree','mountain','ocean','city',
  'car','airplane','train','ship','bridge','road','door','window','table','chair',
  'phone','computer','camera','music','dance','sport','football','tennis','swimming','running',
  'doctor','teacher','student','engineer','scientist','artist','writer','farmer','soldier','chef',
  'hospital','school','library','museum','market','factory','office','hotel','restaurant','park',
  'sun','moon','star','cloud','rain','snow','wind','thunder','earthquake','volcano',
  'lion','tiger','elephant','giraffe','dolphin','eagle','snake','butterfly','bee','shark',
  'flower','rose','daisy','tulip','grass','forest','desert','jungle','river','lake',
  'gold','silver','diamond','iron','coal','oil','gas','electricity','solar','nuclear',
  'government','democracy','election','parliament','justice','law','freedom','peace','war','history',
  'science','mathematics','chemistry','biology','physics','astronomy','geography','psychology','philosophy','economics',
  'money','bank','investment','trade','market','business','company','industry','agriculture','energy',
  'family','marriage','children','education','health','medicine','surgery','vaccine','nutrition','exercise',
  'culture','religion','tradition','festival','ceremony','painting','sculpture','theater','cinema','architecture',
  'pollution','recycling','climate','environment','ecosystem','biodiversity','conservation','sustainability','technology','innovation',
  'communication','internet','network','database','software','hardware','robot','intelligence','satellite','telescope',
  'construction','design','material','structure','foundation','ceiling','floor','wall','roof','ladder',
  'adventure','travel','tourism','exploration','discovery','expedition','journey','destination','heritage','landmark',
  'anxiety','depression','therapy','meditation','mindfulness','wellness','fitness','yoga','nutrition','sleep',
  'leadership','teamwork','creativity','strategy','management','organization','productivity','solution','challenge','opportunity',
  'planet','galaxy','universe','gravity','orbit','atmosphere','comet','asteroid','nebula','constellation',
  'genome','evolution','species','habitat','extinction','reproduction','adaptation','predator','prey','migration',
  'constitution','legislature','judiciary','executive','policy','regulation','taxation','freedom','rights','equality',
  'hypothesis','experiment','observation','conclusion','theory','research','methodology','analysis','data','statistics',
  'abundance','achievement','adaptation','administration','advantage','agriculture','alternative','ambition','application','architecture',
  'assessment','authority','awareness','balance','behavior','benefit','capacity','challenge','characteristic','collaboration',
  'community','competition','concept','conflict','consequence','contribution','cooperation','coordination','criticism','currency',
  'decision','democracy','development','discovery','distribution','diversity','economy','efficiency','employment','evaluation',
  'evidence','experience','failure','finance','flexibility','foundation','generation','globalization','guidance','harmony',
  'hierarchy','identity','imagination','implementation','improvement','independence','inequality','infrastructure','integration','intelligence',
  'invention','investment','isolation','justice','knowledge','leadership','legislation','motivation','navigation','negotiation',
  'observation','organization','partnership','perception','pollution','population','potential','prevention','priority','productivity',
  'psychology','recognition','regulation','relationship','representation','responsibility','revolution','satisfaction','security','selection',
  'separation','significance','simulation','society','solution','specification','strategy','sustainability','technology','transformation',
  'transition','understanding','urbanization','validation','variation','visualization','vulnerability','welfare','wilderness','wisdom',
  'notebook','pencil','keyboard','monitor','printer','tablet','headphones','microphone','speaker','battery',
  'sunrise','sunset','rainbow','waterfall','glacier','coral','savanna','tundra','wetland','canyon',
  'cathedral','mosque','temple','palace','castle','skyscraper','stadium','harbor','airport','subway',
  'bread','rice','pasta','cheese','butter','sugar','salt','pepper','coffee','tea',
  'bicycle','motorcycle','helicopter','submarine','rocket','tractor','crane','excavator','bulldozer','ambulance',
  'guitar','piano','violin','drums','trumpet','saxophone','flute','harp','accordion','cello',
  'painting','sculpture','pottery','weaving','photography','illustration','animation','calligraphy','origami','mosaic',
  'basketball','volleyball','baseball','cricket','rugby','boxing','wrestling','gymnastics','cycling','skiing',
  'hammer','screwdriver','wrench','saw','drill','chisel','pliers','ladder','scaffold','blueprint',
  'vaccine','antibiotic','surgery','transplant','diagnosis','therapy','rehabilitation','prevention','nutrition','genetics',
]

async function downloadImage(word) {
  const path = join(OUT, `${word}.jpg`)
  if (existsSync(path)) return true
  try {
    const searchRes = await fetch(
      `https://new-api.wisdomedu.uz/api/v1/catalogue/search?page=1&per_page=1&search=${encodeURIComponent(word)}&order=asc`,
      { headers: WISDOM_HEADERS }
    )
    if (!searchRes.ok) return false
    const searchData = await searchRes.json()
    const id = searchData.data?.items?.[0]?.id
    if (!id) return false

    const detailRes = await fetch(
      `https://new-api.wisdomedu.uz/api/v1/words/${id}/view`,
      { headers: WISDOM_HEADERS }
    )
    if (!detailRes.ok) return false
    const detailData = await detailRes.json()
    const imgPath = detailData.data?.word?.image
    if (!imgPath) return false

    const imgUrl = `https://new-api.wisdomedu.uz${imgPath}`
    const img = await fetch(imgUrl, { headers: WISDOM_HEADERS })
    if (!img.ok) return false
    writeFileSync(path, Buffer.from(await img.arrayBuffer()))
    return true
  } catch { return false }
}

let total = 0, success = 0
for (let i = 0; i < WORDS.length; i += 6) {
  const batch = WORDS.slice(i, i + 6)
  const results = await Promise.all(batch.map(downloadImage))
  success += results.filter(Boolean).length
  total += batch.length
  if (i % 60 === 0) process.stdout.write(`\r${total}/${WORDS.length} — found: ${success}`)
  await new Promise(r => setTimeout(r, 300))
}
console.log(`\nDone: ${success}/${WORDS.length} images in web/public/vocab-images/`)
