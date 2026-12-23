const OPENING = "Lorem ipsum dolor sit amet, consectetur adipiscing elit";
const WORDS =
  `ac accumsan ad aenean aliquam aliquet amet ante aptent arcu at auctor augue bibendum blandit commodo
  condimentum congue consectetur consequat convallis cras cum curabitur cursus dapibus diam dictum dignissim
  dolor donec dui duis efficitur egestas eget eleifend elementum elit enim erat eros est et etiam eu euismod
  ex facilisis fames faucibus felis fermentum feugiat finibus fringilla fusce gravida habitant hendrerit iaculis
  id imperdiet in integer interdum ipsum justo lacinia lacus laoreet lectus leo libero ligula lobortis lorem
  luctus maecenas magna malesuada massa mattis mauris maximus metus mi molestie mollis morbi nam nec neque nibh
  nisi nisl non nulla nunc odio orci ornare pellentesque pharetra placerat porta porttitor posuere praesent
  pretium primis proin pulvinar purus quam quis quisque rhoncus risus rutrum sagittis sapien scelerisque sed sem
  semper sit sodales sollicitudin suscipit suspendisse tellus tempor tempus tincidunt tortor tristique turpis
  ullamcorper ultrices urna ut varius vehicula vel velit venenatis vestibulum vitae vivamus viverra volutpat
  vulputate`.split(/\s+/);

const between = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

function sentence(): string {
  const count = between(6, 14);
  const comma = count > 8 ? between(3, count - 4) : -1;
  let previous = "";
  const words = Array.from({ length: count }, (_, i) => {
    let word = previous;
    while (word === previous) word = WORDS[between(0, WORDS.length - 1)];
    previous = word;
    return i === comma ? `${word},` : word;
  });
  const text = words.join(" ");
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

/** Placeholder paragraphs that start with the familiar words. */
export function loremIpsum(paragraphs: number): string {
  return Array.from({ length: paragraphs }, (_, p) => {
    const sentences = Array.from({ length: between(4, 7) }, sentence);
    if (p === 0) sentences[0] = `${OPENING}.`;
    return sentences.join(" ");
  }).join("\n\n");
}
