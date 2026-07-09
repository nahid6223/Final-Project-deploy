using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class FilmCategory
    {
        public Guid FilmId { get; set; }
        public Film Film { get; set; }
        public Guid CategoryId { get; set; }
        public Category Category { get; set; }
    }
}
