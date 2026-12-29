-- Sample guides. Run once, after schema.sql. **double asterisks** mark bold clue terms.

create function pg_temp.inline(p_text text) returns jsonb
language sql as $$
  select jsonb_agg(
    case when n % 2 = 0
      then jsonb_build_object('type', 'text', 'text', part, 'marks', jsonb_build_array(jsonb_build_object('type', 'bold')))
      else jsonb_build_object('type', 'text', 'text', part)
    end order by n)
  from unnest(string_to_array(p_text, '**')) with ordinality as s(part, n)
  where part <> ''
$$;

create function pg_temp.seed(p_title text, p_level text, p_category text, p_intro text, p_items text[])
returns void language plpgsql as $$
declare
  item text[];
  nodes jsonb;
begin
  nodes := jsonb_build_array(jsonb_build_object('type', 'paragraph', 'content', pg_temp.inline(p_intro)));
  foreach item slice 1 in array p_items loop
    nodes := nodes
      || jsonb_build_object('type', 'heading', 'attrs', jsonb_build_object('level', 2), 'content', pg_temp.inline(item[1]))
      || jsonb_build_object('type', 'paragraph', 'content', pg_temp.inline(item[2]));
  end loop;
  perform public.create_guide(p_title, p_level, p_category,
    jsonb_build_object('type', 'doc', 'content', nodes), 'Sample guide', null);
end $$;

select pg_temp.seed('You Gotta Know These Shakespeare Tragedies', 'middle-school', 'literature',
  'Sample guide: check facts and add to it. Buzz on minor characters before the title roles.',
  array[
    ['Hamlet', 'The prince of Denmark stages **The Mousetrap** to test his uncle **Claudius**. He stabs **Polonius** through an arras; **Ophelia** drowns.'],
    ['Macbeth', 'Three witches greet a thane of **Glamis**. After murdering **Duncan** he sees **Banquo''s** ghost, and is killed by **Macduff**, who was "from his mother''s womb untimely ripped."'],
    ['King Lear', 'An aging king divides Britain between **Goneril** and **Regan** and disowns **Cordelia**. **Gloucester** is blinded; his son **Edgar** poses as **Poor Tom**.'],
    ['Othello', '**Iago** uses a strawberry-spotted **handkerchief** to convince the Moor that **Desdemona** has been unfaithful with **Cassio**.'],
    ['Romeo and Juliet', '**Mercutio** delivers the **Queen Mab** speech and is killed by **Tybalt**. **Friar Laurence** supplies the sleeping potion.']
  ]);

select pg_temp.seed('You Gotta Know These Roman Emperors', 'high-school', 'history',
  'Sample guide: check facts and add to it.',
  array[
    ['Augustus', 'Born Octavian, he defeated Antony and Cleopatra at **Actium** (31 BC). His **Res Gestae** lists his deeds; Varus lost three legions for him at the **Teutoburg Forest**.'],
    ['Nero', 'Tutored by **Seneca**, he had his mother **Agrippina** killed. After the fire of **AD 64** he built the **Domus Aurea**.'],
    ['Trajan', 'The empire reached its greatest extent under him. A **column** in Rome depicts his **Dacian Wars**; **Pliny the Younger** wrote to him about Christians.'],
    ['Hadrian', 'Built a **wall** across northern Britain, rebuilt the **Pantheon**, and mourned **Antinous**. The **Bar Kokhba revolt** broke out in his reign.'],
    ['Constantine', 'Won at the **Milvian Bridge** (312), issued the **Edict of Milan** (313), called the **Council of Nicaea** (325) and refounded Byzantium.']
  ]);

select pg_temp.seed('You Gotta Know These Fundamental Particles', 'high-school', 'science',
  'Sample guide: check facts and add to it.',
  array[
    ['Electron', 'Discovered by **J. J. Thomson** in 1897 using **cathode rays**. **Millikan''s oil drop** experiment measured its charge.'],
    ['Photon', 'Massless, spin-1 carrier of **electromagnetism**. Einstein invoked light quanta to explain the **photoelectric effect**.'],
    ['Neutrino', 'Postulated by **Pauli** to conserve energy in **beta decay**, detected by **Cowan and Reines**. It oscillates between three flavors.'],
    ['Quarks', 'Six flavors: up, down, charm, strange, top, bottom. **Gell-Mann** and **Zweig** proposed them; **color confinement** keeps them bound.'],
    ['Higgs boson', 'A **spin-0** particle tied to the field that gives W and Z bosons mass. Observed at CERN''s **ATLAS** and **CMS** detectors in 2012.']
  ]);

select pg_temp.seed('You Gotta Know These Impressionist Painters', 'high-school', 'fine-arts',
  'Sample guide: check facts and add to it.',
  array[
    ['Claude Monet', '**Impression, Sunrise** named the movement. Painted series of **haystacks**, **Rouen Cathedral** and the **water lilies** at Giverny.'],
    ['Pierre-Auguste Renoir', '**Luncheon of the Boating Party** and **Bal du moulin de la Galette**.'],
    ['Edgar Degas', 'Ballet dancers, the sculpture **Little Dancer Aged Fourteen**, and the café scene **L''Absinthe**.'],
    ['Camille Pissarro', 'The only painter to show at all **eight** Impressionist exhibitions. Painted the **Boulevard Montmartre** series.'],
    ['Berthe Morisot', 'Painted **The Cradle**; married **Eugène Manet**, brother of Édouard.']
  ]);

select pg_temp.seed('You Gotta Know These World Religious Texts', 'high-school', 'religion',
  'Sample guide: check facts and add to it.',
  array[
    ['Bhagavad Gita', 'Part of the **Mahabharata**: **Krishna**, as charioteer, counsels the warrior **Arjuna** on duty before the battle of **Kurukshetra**.'],
    ['Quran', '114 **surahs**, opening with **Al-Fatiha**, revealed to Muhammad through the angel **Jibril**.'],
    ['Talmud', 'The **Mishnah**, compiled under **Judah ha-Nasi**, plus its commentary the **Gemara**. It has Babylonian and Jerusalem versions.'],
    ['Guru Granth Sahib', 'The Sikh scripture, regarded as the living **Guru**. **Guru Arjan** compiled its first form, the **Adi Granth**.'],
    ['Tao Te Ching', '81 short chapters attributed to **Laozi**, praising **wu wei** (effortless action).']
  ]);

select pg_temp.seed('You Gotta Know These Norse Gods', 'middle-school', 'mythology',
  'Sample guide: check facts and add to it.',
  array[
    ['Odin', 'Gave an eye to drink from **Mimir''s well**. Rides eight-legged **Sleipnir**, wields **Gungnir**, and keeps ravens **Huginn** and **Muninn**.'],
    ['Thor', 'Wields **Mjolnir**. At **Ragnarok** he kills the serpent **Jormungandr** and dies after nine steps.'],
    ['Loki', 'Father of **Fenrir**, **Hel** and Jormungandr. He is bound beneath a serpent while his wife **Sigyn** catches its venom.'],
    ['Freyja', 'Owns the necklace **Brisingamen** and a chariot drawn by **cats**. Receives half the slain in **Folkvangr**.'],
    ['Baldr', 'Killed by the blind **Hodr** with a dart of **mistletoe**, guided by Loki.']
  ]);

select pg_temp.seed('You Gotta Know These Thought Experiments', 'college', 'philosophy',
  'Sample guide: check facts and add to it.',
  array[
    ['Allegory of the Cave', 'In Plato''s **Republic**, prisoners mistake **shadows** on a wall for reality.'],
    ['Veil of ignorance', '**John Rawls**, **A Theory of Justice**: choose principles from an **original position** without knowing your place in society.'],
    ['Trolley problem', 'Introduced by **Philippa Foot** and developed by **Judith Jarvis Thomson**: divert a trolley to kill one instead of five?'],
    ['Chinese room', '**John Searle** argues that following symbol rules is not understanding, against **strong AI**.'],
    ['Mary''s room', '**Frank Jackson''s** color scientist who has never seen red; the **knowledge argument** against physicalism.']
  ]);

select pg_temp.seed('You Gotta Know These Psychology Experiments', 'college', 'social-science',
  'Sample guide: check facts and add to it. Several are contested on ethics or replication.',
  array[
    ['Milgram obedience study', 'Subjects were told to give rising **electric shocks** to a "learner"; many continued to the maximum.'],
    ['Stanford prison experiment', '**Philip Zimbardo**, 1971: students assigned as guards and prisoners. Ended after **six days**; its validity is widely disputed.'],
    ['Asch conformity experiments', 'Participants judged **line lengths** while confederates gave wrong answers.'],
    ['Bobo doll experiment', '**Albert Bandura** showed children imitating adult aggression: **social learning theory**.'],
    ['Little Albert', '**John B. Watson** and **Rosalie Rayner** conditioned an infant to fear a **white rat**.']
  ]);

select pg_temp.seed('You Gotta Know These Rivers', 'middle-school', 'geography',
  'Sample guide: check facts and add to it.',
  array[
    ['Nile', 'The **White Nile** and **Blue Nile** meet at **Khartoum**. The **Aswan High Dam** created **Lake Nasser**.'],
    ['Amazon', 'The largest river by discharge. Its tributaries include the **Rio Negro**, which meets it near **Manaus**, and the **Madeira**.'],
    ['Danube', 'Rises in the **Black Forest** and reaches the **Black Sea**, passing **Vienna**, **Bratislava**, **Budapest** and **Belgrade**.'],
    ['Mekong', 'Flows from the **Tibetan Plateau** to a delta in **Vietnam**; it feeds Cambodia''s **Tonle Sap**.'],
    ['Yangtze', 'The longest river in Asia, site of the **Three Gorges Dam**; it reaches the sea near **Shanghai**.']
  ]);
