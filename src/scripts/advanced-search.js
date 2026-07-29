export function getChecked(checkboxName) {
    // 1. Find all checked checkboxes with the name "color"
    const checkboxes = document.querySelectorAll(
        `input[name="${checkboxName}"]:checked`,
    );

    if (!checkboxes) console.log("err");

    // 2. Extract the values into an array
    const values = Array.from(checkboxes).map((cb) => cb.value);

    const value = checkboxes[0].value;

    return value;
}
