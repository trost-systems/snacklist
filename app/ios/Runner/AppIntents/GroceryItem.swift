import AppIntents
import Foundation

/// A common grocery, the value of "Add <grocery> to Snacklist". Unlike ItemSuggestion, whose names
/// come from the household's own list, Xcode trains these into the phrase model at build time, so
/// "Add milk to Snacklist" works before the household ever wrote "Milch" (job 503). Each title is
/// a key of Localizable.xcstrings: the German there is what Siri matches in German and what a
/// German request adds. Every case costs one phrase per grocery phrase and language of Apple's
/// 1,000 (scripts/siri-phrases.ts counts them); no synonyms for the same reason.
enum GroceryItem: String, AppEnum, CaseIterable {
  case milk
  case eggs
  case butter
  case bread
  case rolls
  case cheese
  case yogurt
  case cream
  case creamCheese
  case mozzarella
  case oatMilk
  case apples
  case bananas
  case pears
  case lemons
  case oranges
  case grapes
  case strawberries
  case tomatoes
  case potatoes
  case onions
  case garlic
  case carrots
  case cucumbers
  case peppers
  case lettuce
  case mushrooms
  case broccoli
  case cauliflower
  case spinach
  case coffee
  case tea
  case sugar
  case flour
  case yeast
  case salt
  case rice
  case pasta
  case noodles
  case oats
  case cereal
  case honey
  case jam
  case oliveOil
  case vinegar
  case ketchup
  case mustard
  case tuna
  case chocolate
  case crisps
  case cookies
  case iceCream
  case pizza
  case water
  case mineralWater
  case juice
  case orangeJuice
  case beer
  case wine
  case chicken
  case mince
  case ham
  case salami
  case sausages
  case bacon
  case fish
  case salmon
  case toiletPaper
  case paperTowels
  case dishSoap
  case detergent
  case trashBags
  case toothpaste
  case shampoo
  case soap
  case tissues
  case diapers
  case catFood

  static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Grocery")
  static let caseDisplayRepresentations: [GroceryItem: DisplayRepresentation] = [
    .milk: "Milk",
    .eggs: "Eggs",
    .butter: "Butter",
    .bread: "Bread",
    .rolls: "Bread rolls",
    .cheese: "Cheese",
    .yogurt: "Yogurt",
    .cream: "Cream",
    .creamCheese: "Cream cheese",
    .mozzarella: "Mozzarella",
    .oatMilk: "Oat milk",
    .apples: "Apples",
    .bananas: "Bananas",
    .pears: "Pears",
    .lemons: "Lemons",
    .oranges: "Oranges",
    .grapes: "Grapes",
    .strawberries: "Strawberries",
    .tomatoes: "Tomatoes",
    .potatoes: "Potatoes",
    .onions: "Onions",
    .garlic: "Garlic",
    .carrots: "Carrots",
    .cucumbers: "Cucumbers",
    .peppers: "Peppers",
    .lettuce: "Lettuce",
    .mushrooms: "Mushrooms",
    .broccoli: "Broccoli",
    .cauliflower: "Cauliflower",
    .spinach: "Spinach",
    .coffee: "Coffee",
    .tea: "Tea",
    .sugar: "Sugar",
    .flour: "Flour",
    .yeast: "Yeast",
    .salt: "Salt",
    .rice: "Rice",
    .pasta: "Pasta",
    .noodles: "Noodles",
    .oats: "Oats",
    .cereal: "Cereal",
    .honey: "Honey",
    .jam: "Jam",
    .oliveOil: "Olive oil",
    .vinegar: "Vinegar",
    .ketchup: "Ketchup",
    .mustard: "Mustard",
    .tuna: "Tuna",
    .chocolate: "Chocolate",
    .crisps: "Crisps",
    .cookies: "Cookies",
    .iceCream: "Ice cream",
    .pizza: "Pizza",
    .water: "Water",
    .mineralWater: "Mineral water",
    .juice: "Juice",
    .orangeJuice: "Orange juice",
    .beer: "Beer",
    .wine: "Wine",
    .chicken: "Chicken",
    .mince: "Minced meat",
    .ham: "Ham",
    .salami: "Salami",
    .sausages: "Sausages",
    .bacon: "Bacon",
    .fish: "Fish",
    .salmon: "Salmon",
    .toiletPaper: "Toilet paper",
    .paperTowels: "Paper towels",
    .dishSoap: "Dish soap",
    .detergent: "Laundry detergent",
    .trashBags: "Trash bags",
    .toothpaste: "Toothpaste",
    .shampoo: "Shampoo",
    .soap: "Soap",
    .tissues: "Tissues",
    .diapers: "Diapers",
    .catFood: "Cat food",
  ]

  /// The title in `lang`, what goes to `voice` in the language Siri listened in.
  func name(in lang: VoiceLanguage, bundle main: Bundle = .main) -> String {
    let key = Self.caseDisplayRepresentations[self]?.title.key ?? rawValue
    let bundle = main.path(forResource: lang.rawValue, ofType: "lproj").flatMap(Bundle.init(path:)) ?? main
    return bundle.localizedString(forKey: key, value: nil, table: nil)
  }
}
