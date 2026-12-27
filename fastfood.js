// Werte je Portion, so wie verkauft: Name|kcal|Eiweiß|Kohlenhydrate|Fett. Stand Oktober 2026.
// Grundlage: Angaben von mcdonalds.com/de und burgerking.de, zusammengestellt über nutriscan.app
const M = `Big Mac|545|27|42|29
Hamburger|259|13|29|9.5
Cheeseburger|307|16|30|13
Double Cheeseburger|460|27|31|25
McDouble Chili Cheese|435|26|28|24
Hamburger Royal Cheese|549|33|38|29
Hamburger Royal TS|536|30|36|29
Double Hamburger Royal Cheese|800|54|38|48
Double Hamburger Royal TS|835|54|37|52
Big Tasty Bacon|912|49|51|57
Double Beef Classic|497|23|37|28
Chickenburger|293|11|34|8.7
McChicken|451|18|49|20
McCrispy|525|24|58|21
McVeggie TS|449|20|50|17
Fish Filet Classic|393|17|40|18
6 Chicken McNuggets|267|16|18|14
9 Chicken McNuggets|401|24|27|21
20 Chicken McNuggets|892|54|60|47
6 McPlant Nuggets|284|13|21|16
9 McPlant Nuggets|426|20|31|23
20 McPlant Nuggets|947|44|69|52
McWrap Veggie Honig-Senf|487|20|52|20
Pommes Frites klein|231|2.8|29|11
Pommes Frites mittel|329|3.9|41|16
Pommes Frites groß|463|5.5|58|22
Big Chicken Salad|280|14|19|15
Big Veggie Salad|191|13|16|6.9
Barbecue Sauce|48|0.2|11|0.3
Senf Sauce|59|0.6|6.4|3.3
Süßsauer Sauce|49|0.1|11|0.3
Curry Sauce|47|0.3|10|0.4
Ketchup|28|0.4|6.4|0.1
Mayonnaise|141|0.2|0.4|15
Balsamico Dressing|22|0|3.2|0.8
Sour Cream-Schnittlauch Dip|112|0.3|0.5|12
Sweet Chili Sauce|67|0.2|16|0
Honig-Senf Dressing|118|0.6|9.3|8.4
Buttercroissant|335|6.1|39|17
McMuffin Bacon & Egg|297|17|26|13
McMuffin Egg|273|16|26|12
McMuffin Sausage & Egg|417|25|26|23
McMuffin Fresh Chicken|355|15|37|16
McToast Bacon & Cheese|279|13|27|13
Big Morning Farmer|534|26|38|30
Big Morning Chicken|469|19|37|22
Big Morning Egg|453|21|37|24
McWrap Rührei Cheese|487|22|38|27
McWrap Rührei Bacon|565|27|39|33
6 Mini Pancakes|183|3.4|19|10
12 Mini Pancakes|365|6.7|37|21
2 McGriddles Pancakes|335|4.7|45|15
McFlurry Original|197|4.8|33|5.2
McSundae Original|155|4|25|4.1
McSundae mit Schoko-Sauce|285|5.5|46|8.4
McSundae mit Karamell-Sauce|286|4.7|53|6.1
Heiße Apfeltasche|228|2.3|28|12
Milchshake Vanille 0,4 l|313|8.1|57|5.9
Milchshake Erdbeere 0,4 l|316|8.1|58|5.9
Milchshake Banane 0,4 l|272|7.2|49|5.3
Iced Coffee Shake Choc 0,4 l|485|9.5|76|15
Triple Choc Cookie|383|4.2|46|19
Himbeer-White Choc Cookie|385|3.9|49|19
N.Y. Style Cheesecake|469|8|42|30
Choc-Nut Brownie|275|3.5|27|17
Schoko-Banane Donut|247|3.4|30|12
Pistachio Cream Donut|356|5|36|21
McPops mit nutella|122|1.8|13|7
Kirsch-Streusel Kuchen|358|4.5|55|13
Apfel-Zimt Kuchen|401|4.2|51|20
Coca-Cola 0,5 l|200|0|50|0
Fanta 0,5 l|185|0|45|0
Sprite 0,5 l|159|0|38|0
Lift Apfelschorle 0,5 l|128|0|31|0
Orangensaft 0,25 l|120|2|25|0
Kakao grande|378|14|45|14
Cappuccino small|41|2.2|3.1|2.2
Cappuccino grande|82|4.3|6.1|4.4
Latte Macchiato grande|110|5.7|8.1|6
Iced Latte|97|5.1|7.2|5.3`, B = `Whopper|613|27.3|51|32.6
Double Whopper|846|47.1|51.1|49.6
Whopper Jr.|315|13.4|29.3|15.3
Whopper Cheese Tortilla|710|32.5|50.5|41.4
Chili Cheese Beef Tortilla|816|35|57|48.5
X-tra Long Chili Cheese|703|37.5|43.1|40.9
Big King|501|26.5|30.4|29.4
Big King XXL|940|53.7|50.4|57.2
Bacon King|1026|59.7|49.5|64.6
Hamburger|267|13.3|30.5|9.4
Cheeseburger|307|15.6|30.8|12.5
Double Cheeseburger|435|26.5|30.5|22.1
Chili Cheese Burger|381|15.7|28.8|21.5
Double Chili Cheese Burger|475|24.3|28.9|28.1
Crispy Chicken|493|16.2|40.8|28.6
Long Chicken|595|22.1|53.9|31.4
Chicken Nugget Burger|357|12.5|38.7|16
Crispy Chicken Tortilla|664|21.7|63.5|35.2
Chili Cheese Chicken Tortilla|809|26.7|69.9|45.5
2 Chicken Tenders|244|16.5|17|11.9
4 Chicken Tenders|488|33|34|23.8
8 Chicken Tenders|975|66.1|68|47.6
6 King Nuggets|271|15.7|18.4|14.7
9 King Nuggets|407|23.6|27.5|22
20 King Nuggets|904|52.4|61.2|49
6 Flame Wings|523|50|11.7|30.7
9 Flame Wings|784|75|17.5|46
15 Flame Wings|1307|125.6|29.2|76.7
Plant-based Whopper|565|24.9|53|26.1
Plant-based Whopper Jr.|298|12.5|30.4|12.9
Plant-based Whopper Cheese Tortilla|661|30.1|52.5|34.9
Plant-based Big King|435|24.8|31.4|21.5
Plant-based Big King XXL|844|48.9|54.6|44.2
Plant-based Hamburger|253|12.5|31.9|7
Plant-based Cheeseburger|292|14.8|32.3|10.1
Plant-based Double Cheeseburger|410|24.8|34.2|17.4
Plant-based Chili Cheese Burger|366|14.9|30.2|19.1
Plant-based Double Chili Cheese Burger|445|22.6|31.8|23.3
Plant-based Chili Cheese Tortilla|768|32.6|59.1|42
Plant-based X-tra Long Chili Cheese|659|35|47|34
Plant-based Crispy Chicken|443|10.7|40.3|24.9
Plant-based Double Crispy Chicken|618|16.5|52.2|35.4
Plant-based Long Chicken|583|16.3|55|30.8
Plant-based Nugget Burger|364|9.5|41.7|16.2
6 Plant-based Nuggets|284|9.7|24.2|15
9 Plant-based Nuggets|426|14.6|36.3|22.6
20 Plant-based Nuggets|810|26.3|71.6|42.8
King Pommes klein|243|3.1|32.3|11.1
King Pommes mittel|313|3.9|41.6|14.3
King Pommes groß|429|5.4|57.1|19.6
Pommes Chili Cheese Style|520|5.2|47.4|32.2
6 Chili Cheese Nuggets|318|10.1|31.1|16.7
9 Chili Cheese Nuggets|477|15.1|46.7|25
20 Chili Cheese Nuggets|1061|33.5|103.7|55.7
6 Onion Rings|171|2.8|21.4|8.2
9 Onion Rings|256|4.1|32.1|12.3
Tandoori Style Cauli Wings|303|4.5|36.9|14.4
BBQ Cauli Wings|364|4.8|46.2|17.2
King Salat|28|1.6|4.2|0.4
Snack Salat|15|0.9|2.2|0.2
XXL Chili Cheese Dip|523|1.6|14.6|50.2
XXL Cheese Dip|285|11.5|10.7|21.9
Ketchup|23|0.2|5.3|0.1
Pommes-Sauce|65|0.1|2.9|6
Chipotle Ranch Dip|69|0.1|3.8|5.7
Teriyaki Dip|35|0.4|7.5|0.2
Sweet & Sour Dip|47|0.1|9.3|0.8
BBQ Dip|45|0.3|10.5|0.3
Curry Dip|46|0.1|11|0.3
Sour Cream Dip|61|0.3|4|4.8
Essig & Öl Dressing|203|0.1|6.5|19.4
Joghurt Dressing|119|0.8|4.3|11
Honig-Senf Dressing|68|0.8|9.9|2.4
Breakfast King|820|42.9|48.1|49.9
Breakfast Tortilla|760|29.1|64.5|42
King Toasty Cheese|226|9|26.1|8.8
King Toasty Egg|324|16.3|27.7|15.5
King Toasty Bacon|246|10.6|26.1|10.3
King Toasty Bacon Egg|344|17.9|27.8|17
15 Churros Schokosauce|393|6.7|54.4|14.6
15 Churros Karamellsauce|390|6.4|55.4|14.6
15 Churros Erdbeersauce|395|6.4|56.4|14.6
15 Churros Zimt & Zucker|337|5.9|42.4|14.1
Donut|305|4.4|28|19
Hot Brownie|326|4.8|33|18.7
Hot Brownie mit Eis|485|8.1|61.7|22.9
Hot Blondie|354|5.2|39.9|19.4
Hot Blondie mit Eis|419|6.7|50.8|21.2
King Fusion Oreo|352|6.2|55.2|11.3
King Fusion Smarties Erdbeere|409|6.3|69.6|11.2
King Sundae Vanille|171|3.8|28.3|4.6
King Sundae Schoko|227|4.6|40.5|4.8
King Sundae Karamell|224|4.2|41|4.6
King Sundae Erdbeere|229|3.8|42.4|4.6
King Shake Vanille small|134|4.2|21.8|3.4
King Shake Vanille medium|254|7.9|41.3|6.4
King Shake Vanille large|317|9.8|51.5|7.9
King Shake Schoko small|230|4.5|44.3|3.7
King Shake Schoko medium|440|8.6|84.9|7
King Shake Schoko large|487|10.8|88.7|9.6
King Shake Erdbeere small|196|4.2|37.3|3.4
King Shake Erdbeere medium|374|7.9|71.2|6.4
King Shake Erdbeere large|467|9.9|88.9|7.9
Coca-Cola 0,25 l|105|0|26.5|0
Coca-Cola 0,4 l|168|0|42.4|0
Coca-Cola 0,5 l|210|0|54|0
Fanta 0,4 l|128|0|32|0
Fanta 0,5 l|160|0|40|0
Sprite 0,4 l|132|0|31.6|0
Sprite 0,5 l|165|0|39.5|0
Fuze Tea 0,4 l|120|0|28.8|0
Fuze Tea 0,5 l|150|0|36|0
Lift Apfelschorle 0,5 l|125|0.6|30|0.6`;
// "por" heißt: Die Werte gelten für eine ganze Portion statt für 100 g. Intern zählt eine Portion als 100.
const make = (text, brand, words) => text.split('\n').map(l => {
  const [n, kcal, p, c, f] = l.split('|'), name = `${n}, ${brand}`;
  return { name, kcal: +kcal, p: +p, c: +c, f: +f, g: 100, piece: 100, pcs: true, unit: 'Portion', por: true, key: `${name} ${name.replace(/[\s-]/g, '')} ${words}`.toLowerCase() };
});
export default [...make(M, 'McDonald’s', "mcdonalds mcdonald's mc donalds mecces mcces mäcces mäckes meckes mces"), ...make(B, 'Burger King', 'burgerking bk')];
