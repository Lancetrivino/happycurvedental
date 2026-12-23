// Long-form content for each service page (/services/:category/:service), keyed by the
// service slug in services.js. Prices are NOT written here; the page reads them from services.js.
//
// TODO(client): DRAFT written by the developer from general dental information.
// The clinic's dentists must review every overview, benefit, step and FAQ before launch.

export const serviceDetails = {
  'oral-prophylaxis': {
    overview: [
      'Oral prophylaxis is a professional cleaning that removes the plaque and hardened tartar that brushing and flossing can’t reach.',
      'It’s also a chance for your dentist to check your teeth and gums, spot small problems early, and give you advice for caring for your smile at home.',
    ],
    benefits: [
      { title: 'Healthier gums', text: 'Removing tartar helps prevent gum swelling, bleeding and gum disease.' },
      { title: 'Fresher breath', text: 'Cleaning away build-up removes a common cause of bad breath.' },
      { title: 'A brighter smile', text: 'Polishing lifts surface stains from coffee, tea and food.' },
      { title: 'Problems caught early', text: 'A regular check means small issues are found before they need bigger treatment.' },
    ],
    steps: [
      { title: 'Check-up', text: 'Your dentist looks at your teeth and gums and asks about any concerns.' },
      { title: 'Scaling', text: 'Plaque and tartar are gently removed from above and just below the gumline.' },
      { title: 'Polishing', text: 'Teeth are polished smooth to remove stains and make it harder for plaque to stick.' },
      { title: 'Advice', text: 'We share tips for brushing and flossing, and when to come back.' },
    ],
    faqs: [
      { q: 'How often should I have a cleaning?', a: 'Most people do well with a cleaning every six months. Your dentist may suggest a different schedule depending on your gums.' },
      { q: 'Does cleaning hurt?', a: 'Most patients feel only mild pressure or vibration. If your gums are sensitive, tell your dentist so they can go slowly.' },
      { q: 'Will my gums bleed?', a: 'A little bleeding can happen if your gums are inflamed. It usually settles quickly and improves with regular cleanings.' },
      { q: 'How long does it take?', a: 'Usually about 30 to 60 minutes, depending on how much build-up there is.' },
    ],
  },

  restoration: {
    overview: [
      'A restoration, or pasta, repairs a tooth that has a cavity, a small chip or a worn edge.',
      'We use tooth-coloured filling material that is shaped and polished to match your natural tooth, so the repair blends in.',
    ],
    benefits: [
      { title: 'Stops decay spreading', text: 'Removing decay early helps protect the rest of the tooth.' },
      { title: 'Natural look', text: 'Tooth-coloured material is matched to the shade of your teeth.' },
      { title: 'Comfortable chewing', text: 'Restores the shape of the tooth so you can bite normally again.' },
      { title: 'Usually one visit', text: 'Most fillings are done in a single appointment.' },
    ],
    steps: [
      { title: 'Check', text: 'Your dentist examines the tooth to see how deep the cavity or chip is.' },
      { title: 'Preparation', text: 'The area is numbed if needed, and decay is gently removed.' },
      { title: 'Filling', text: 'Tooth-coloured material is placed in layers and hardened with a curing light.' },
      { title: 'Shaping', text: 'The filling is shaped and polished so your bite feels right.' },
    ],
    faqs: [
      { q: 'Will I need anaesthesia?', a: 'For small, shallow fillings it may not be needed. For deeper cavities, your dentist will numb the area first.' },
      { q: 'Can I eat right after?', a: 'Tooth-coloured fillings are hardened right away, but wait until the numbness wears off so you don’t bite your cheek.' },
      { q: 'How long does a filling last?', a: 'With good care, many fillings last for years. Regular check-ups help us spot any that need attention.' },
      { q: 'What if the cavity is very deep?', a: 'If decay has reached the nerve, your dentist may recommend a root canal or a crown instead. We’ll explain your options.' },
    ],
  },

  extraction: {
    overview: [
      'An extraction, or bunot, removes a tooth that is too damaged, infected or loose to be saved.',
      'We numb the area first and work carefully to keep you comfortable, then explain how to care for the area while it heals.',
    ],
    benefits: [
      { title: 'Relief from pain', text: 'Removing a badly damaged or infected tooth can ease ongoing pain.' },
      { title: 'Stops infection spreading', text: 'Protects nearby teeth and gums from further problems.' },
      { title: 'Gentle approach', text: 'Local anaesthesia and a careful technique keep you comfortable.' },
      { title: 'Clear aftercare', text: 'You go home with simple instructions for a smooth recovery.' },
    ],
    steps: [
      { title: 'Assessment', text: 'Your dentist checks the tooth and may recommend an X-ray.' },
      { title: 'Numbing', text: 'Local anaesthesia is given so you feel pressure, not pain.' },
      { title: 'Removal', text: 'The tooth is gently loosened and removed.' },
      { title: 'Aftercare', text: 'Gauze is placed to control bleeding, and we explain how to care for the area.' },
    ],
    faqs: [
      { q: 'Does an extraction hurt?', a: 'The area is numbed first, so you should feel pressure but not sharp pain. Some soreness afterwards is normal.' },
      { q: 'How long is recovery?', a: 'Most people feel better within a few days. Full healing of the gum takes a few weeks.' },
      { q: 'What can I eat afterwards?', a: 'Stick to soft, cool food for the first day or two, and avoid using a straw so the area can heal.' },
      { q: 'Should I replace the missing tooth?', a: 'Often, yes. A gap can let nearby teeth shift. Ask us about bridges and dentures.' },
    ],
  },

  veneers: {
    overview: [
      'Veneers are thin, custom-made shells bonded to the front of your teeth. They cover chips, gaps, stains and uneven shapes for a more even smile.',
      'Depending on your goals and budget, veneers can be direct composite, shaped on your teeth in one visit, or ceramic veneers made by a dental laboratory. Your dentist will explain which options suit you.',
    ],
    benefits: [
      { title: 'A natural-looking smile', text: 'Shade and shape are chosen to suit your face and your other teeth.' },
      { title: 'Covers many concerns', text: 'Chips, small gaps, stains and uneven teeth can be improved together.' },
      { title: 'Shaped to suit you', text: 'Shade, shape and length are planned with you so the result looks like your own teeth.' },
      { title: 'A choice of materials', text: 'Choose the material that fits your goals and budget, from direct composite to ceramic.' },
    ],
    steps: [
      { title: 'Consultation', text: 'We talk about the smile you want and check that veneers are right for you.' },
      { title: 'Preparation', text: 'The front of the teeth may be lightly shaped, and impressions are taken.' },
      { title: 'Crafting', text: 'Direct veneers are shaped on your teeth; ceramic veneers are made by a dental lab to your chosen shade and shape.' },
      { title: 'Fitting', text: 'The veneers are bonded in place and polished, and your bite is checked.' },
    ],
    faqs: [
      { q: 'What is the difference between the materials?', a: 'Direct veneers are shaped on your teeth in the clinic. Ceramic veneers are made in a dental lab and are generally stronger and more stain-resistant. Your dentist will help you choose.' },
      { q: 'How many visits will I need?', a: 'Direct veneers can often be done in one visit. Lab-made veneers usually need at least two visits.' },
      { q: 'How long do veneers last?', a: 'With good care, lab-made veneers can last many years. Avoid biting hard objects and keep up regular cleanings.' },
      { q: 'Are veneers priced per tooth?', a: 'Yes. You choose how many teeth to cover, and the price on this page is per tooth.' },
    ],
  },

  crowns: {
    overview: [
      'A cosmetic crown is a tooth-coloured cap that covers the whole visible tooth. Where a veneer only covers the front surface, a crown wraps around every side, so it can change a tooth’s shape, size, colour and apparent alignment all at once.',
      'Crowns suit teeth with deep stains that whitening can’t lift, worn or oddly shaped teeth, teeth that sit slightly out of line, and teeth with large old fillings. Each crown is shaded to blend with your smile.',
    ],
    benefits: [
      { title: 'A full-tooth makeover', text: 'Shape, size and colour are all redesigned, not just the front of the tooth.' },
      { title: 'Hides deep discolouration', text: 'Covers dark or stubborn stains that whitening and thin veneers may not mask.' },
      { title: 'Evens out your smile', text: 'Can make slightly crooked, small or uneven teeth look straighter and more balanced.' },
      { title: 'Natural look', text: 'Shade and shape are matched so the crown looks like a natural tooth.' },
    ],
    steps: [
      { title: 'Smile consultation', text: 'We talk about the look you want and check whether crowns or veneers suit each tooth.' },
      { title: 'Preparation', text: 'The tooth is shaped on all sides and impressions are taken. A temporary crown may be placed.' },
      { title: 'Crafting', text: 'Your crown is made by a dental lab to your chosen shade, shape and size.' },
      { title: 'Fitting', text: 'The crown is cemented in place, polished, and your bite is checked for comfort.' },
    ],
    faqs: [
      { q: 'Should I get crowns or veneers?', a: 'Veneers cover only the front surface and keep more of your natural tooth, so they suit chips, small gaps and stains. Crowns cover the whole tooth and suit bigger changes in shape, size, colour or alignment, or teeth that are also weak. Your dentist will recommend what fits each tooth.' },
      { q: 'Which material looks most natural?', a: 'Porcelain and zirconia are tooth-coloured and stain-resistant. Acrylic (PMMA) is often used as a temporary or budget option. Your dentist will help you choose.' },
      { q: 'How many visits will I need?', a: 'Usually two: one to prepare the tooth and one to fit the finished crown.' },
    ],
  },

  'tooth-whitening': {
    overview: [
      'In-clinic teeth whitening lifts stains caused by coffee, tea, food and time, for a noticeably brighter smile.',
      'Your dentist checks your teeth first and protects your gums during treatment, so the whitening is safe and even.',
    ],
    benefits: [
      { title: 'Visibly brighter teeth', text: 'Lifts deep stains that brushing alone can’t remove.' },
      { title: 'Done by a dentist', text: 'Professional supervision protects your gums and teeth.' },
      { title: 'Quick results', text: 'You can see a difference after a single session.' },
      { title: 'Confidence boost', text: 'A great choice before a wedding, graduation or big event.' },
    ],
    steps: [
      { title: 'Check', text: 'We make sure your teeth and gums are healthy enough for whitening.' },
      { title: 'Protection', text: 'Your gums and lips are covered to keep the gel only on your teeth.' },
      { title: 'Whitening', text: 'The whitening gel is applied and left on for a set time.' },
      { title: 'Aftercare', text: 'We share tips to keep your smile bright for longer.' },
    ],
    faqs: [
      { q: 'Will whitening make my teeth sensitive?', a: 'Some people feel temporary sensitivity for a day or two. It usually fades on its own.' },
      { q: 'Does whitening work on veneers or fillings?', a: 'No. Whitening only changes natural teeth, so existing veneers, crowns and fillings stay the same shade.' },
      { q: 'How long do results last?', a: 'Results can last months to a few years, depending on habits like coffee, tea and smoking.' },
      { q: 'Is it safe?', a: 'When done by a dentist, yes. We check your teeth first and protect your gums during treatment.' },
    ],
  },

  braces: {
    overview: [
      'Braces gently move your teeth into better positions over time, for a straighter smile and a more comfortable bite.',
      'Your dentist plans your treatment and adjusts your braces at regular visits until your teeth reach their new places.',
    ],
    benefits: [
      { title: 'A straighter smile', text: 'Corrects crowding, gaps and crooked teeth.' },
      { title: 'A better bite', text: 'Improves how your upper and lower teeth meet.' },
      { title: 'Easier cleaning', text: 'Straight teeth are easier to brush and floss.' },
      { title: 'For teens and adults', text: 'It’s never too late to straighten your teeth.' },
    ],
    steps: [
      { title: 'Consultation', text: 'We examine your teeth and bite, and may take X-rays and photos.' },
      { title: 'Treatment plan', text: 'Your dentist explains how your teeth will move and how long it may take.' },
      { title: 'Fitting', text: 'Brackets and wires are attached to your teeth.' },
      { title: 'Adjustments', text: 'Regular visits keep your teeth moving in the right direction.' },
    ],
    faqs: [
      { q: 'How long will I wear braces?', a: 'It depends on your teeth. Many treatments take about one to two years. Your dentist will give you an estimate.' },
      { q: 'Do braces hurt?', a: 'You may feel soreness for a few days after fitting and adjustments. It usually settles quickly.' },
      { q: 'How often do I need to visit?', a: 'Usually about once a month for adjustments.' },
      { q: 'What happens after braces come off?', a: 'You’ll wear a retainer to keep your teeth in their new positions.' },
    ],
  },


  'wisdom-tooth-surgery': {
    overview: [
      'Wisdom teeth are the last molars to come in, often in the late teens or twenties. When there isn’t enough room, they can grow sideways or stay trapped under the gum.',
      'Removing problem wisdom teeth can prevent pain, infection and crowding. We take an X-ray first to plan a careful, comfortable procedure.',
    ],
    benefits: [
      { title: 'Relief from pain', text: 'Removes the source of pressure, swelling and recurring pain.' },
      { title: 'Prevents infection', text: 'Partly erupted wisdom teeth can trap food and bacteria.' },
      { title: 'Protects nearby teeth', text: 'Prevents damage to the molars next to them.' },
      { title: 'Planned with X-rays', text: 'We see the tooth’s position before surgery for a careful approach.' },
    ],
    steps: [
      { title: 'X-ray and assessment', text: 'We check the position of the tooth and its roots.' },
      { title: 'Numbing', text: 'Local anaesthesia keeps you comfortable during the procedure.' },
      { title: 'Removal', text: 'The tooth is carefully removed, sometimes in sections.' },
      { title: 'Recovery', text: 'Stitches may be placed, and we explain your aftercare and medicines.' },
    ],
    faqs: [
      { q: 'Do all wisdom teeth need to be removed?', a: 'No. Wisdom teeth that grow in straight and healthy can often stay. We recommend removal when they cause or may cause problems.' },
      { q: 'How long is recovery?', a: 'Most people need a few days of rest. Swelling usually peaks around day two or three, then improves.' },
      { q: 'Will I have stitches?', a: 'Sometimes. Your dentist will tell you whether they dissolve on their own or need to be removed.' },
      { q: 'What should I eat afterwards?', a: 'Soft, cool food like soup, porridge and yoghurt. Avoid hot, spicy and hard food, and don’t use a straw.' },
    ],
  },



  'root-canal-treatment': {
    overview: [
      'Root canal treatment removes infected or inflamed tissue from inside a tooth, then cleans and seals it, so you can keep the tooth instead of having it pulled.',
      'With modern techniques and local anaesthesia, the procedure is much more comfortable than many people expect.',
    ],
    benefits: [
      { title: 'Saves your tooth', text: 'Keeps your natural tooth in place instead of extracting it.' },
      { title: 'Relieves pain', text: 'Treats the infection that causes toothache and swelling.' },
      { title: 'Stops infection spreading', text: 'Cleans out bacteria before they reach nearby areas.' },
      { title: 'Natural chewing', text: 'Once restored, the tooth works like any other.' },
    ],
    steps: [
      { title: 'Assessment', text: 'We examine the tooth and take an X-ray to see the roots.' },
      { title: 'Cleaning', text: 'Under local anaesthesia, infected tissue is removed from inside the tooth.' },
      { title: 'Sealing', text: 'The canals are disinfected, filled and sealed.' },
      { title: 'Restoring', text: 'A filling or crown protects the tooth afterwards.' },
    ],
    faqs: [
      { q: 'Is a root canal painful?', a: 'The tooth is numbed first. Most patients say it feels similar to getting a filling. Mild soreness afterwards is normal.' },
      { q: 'How many visits will I need?', a: 'Often one to three visits, depending on the tooth and the infection.' },
      { q: 'Why is it priced per canal?', a: 'Teeth have different numbers of roots and canals. Front teeth often have one; molars can have three or more.' },
      { q: 'Do I need a crown afterwards?', a: 'Back teeth usually need a crown to protect them from breaking. Your dentist will advise you.' },
    ],
  },
}
