(function attachPromptGenerator(globalScope) {
  const OPERATIONS = ["add", "subtract", "multiply", "divide", "sqrt"];

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function buildPrompt() {
    const operation = OPERATIONS[randInt(0, OPERATIONS.length - 1)];

    switch (operation) {
      case "add": {
        const a = randInt(2, 50);
        const b = randInt(2, 50);
        return `What is ${a} + ${b}? Please answer with only the number.`;
      }
      case "subtract": {
        const a = randInt(20, 99);
        const b = randInt(2, a - 1);
        return `What is ${a} - ${b}? Please answer with only the number.`;
      }
      case "multiply": {
        const a = randInt(2, 15);
        const b = randInt(2, 15);
        return `What is ${a} * ${b}? Please answer with only the number.`;
      }
      case "divide": {
        const divisor = randInt(2, 12);
        const quotient = randInt(2, 20);
        const dividend = divisor * quotient;
        return `What is ${dividend} / ${divisor}? Please answer with only the number.`;
      }
      case "sqrt": {
        const root = randInt(2, 20);
        const value = root * root;
        return `What is the square root of ${value}? Please answer with only the number.`;
      }
      default: {
        return "What is 7 + 5? Please answer with only the number.";
      }
    }
  }

  globalScope.PingPrompts = {
    getRandomPrompt: buildPrompt
  };
})(window);
